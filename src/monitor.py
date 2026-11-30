"""Pembacaan sensor lokal Windows untuk SUHUIN Agent."""
import os
import re
import requests

TIMEOUT = 1.5
LHM_DATA_URL = os.environ.get("SUHUIN_LHM_DATA_URL", "http://localhost:8085/data.json")

def number_from_sensor(value):
    """Ambil angka dari nilai sensor, misalnya '47.4 °C'."""
    if value is None:
        return None
    match = re.search(r"-?\d+(?:[.,]\d+)?", str(value))
    if not match:
        return None
    try:
        return float(match.group(0).replace(",", "."))
    except ValueError:
        return None


def walk_sensors(node, parents=()):
    """Telusuri struktur JSON LibreHardwareMonitor secara rekursif."""
    if isinstance(node, dict):
        label = str(node.get("Text", "") or "")
        context = parents + (label,)
        sensor_type = str(node.get("Type", "") or "").lower()

        if sensor_type == "temperature":
            value = number_from_sensor(node.get("Value"))
            if value is None:
                value = number_from_sensor(node.get("RawValue"))
            if value is not None:
                yield {
                    "name": label.lower(),
                    "context": " ".join(context).lower(),
                    "value": value,
                }

        for child in node.get("Children", []) or []:
            yield from walk_sensors(child, context)

    elif isinstance(node, list):
        for item in node:
            yield from walk_sensors(item, parents)


def get_lhm_sensor_values():
    """Baca suhu CPU/GPU dari REST API LibreHardwareMonitor."""
    response = requests.get(LHM_DATA_URL, timeout=TIMEOUT)
    response.raise_for_status()
    data = response.json()
    sensors = list(walk_sensors(data))

    cpu_sensors = [
        sensor for sensor in sensors
        if any(token in sensor["context"] for token in (
            "cpu", "amd ryzen", "intel core", "processor"
        ))
        and not any(token in sensor["name"] for token in (
            "warning", "critical", "distance"
        ))
    ]

    # Utamakan sensor suhu aktual CPU, bukan batas warning/critical.
    cpu_sensors.sort(key=lambda sensor: (
        0 if any(token in sensor["name"] for token in (
            "package", "tctl", "tdie", "composite", "cpu"
        )) else 1
    ))
    cpu_temp = cpu_sensors[0]["value"] if cpu_sensors else None

    gpu_sensors = [
        sensor for sensor in sensors
        if any(token in sensor["context"] for token in (
            "gpu", "graphics", "radeon", "nvidia"
        ))
        and not any(token in sensor["name"] for token in (
            "warning", "critical", "distance"
        ))
    ]
    gpu_temp = gpu_sensors[0]["value"] if gpu_sensors else None

    return cpu_temp, gpu_temp


def get_windows_sensor_values():
    """Utamakan REST LibreHardwareMonitor; WMI/NVML sebagai fallback."""
    cpu_temp = None
    gpu_temp = None
    gpu_usage = None
    gpu_name = None

    try:
        cpu_temp, gpu_temp = get_lhm_sensor_values()
    except Exception as exc:
        print(f"[INFO] REST LibreHardwareMonitor belum terbaca: {exc}")

    # Fallback WMI jika REST belum menyediakan suhu.
    if cpu_temp is None or gpu_temp is None:
        try:
            import wmi

            for namespace in (
                r"root\LibreHardwareMonitor",
                r"root\OpenHardwareMonitor",
            ):
                try:
                    client = wmi.WMI(namespace=namespace)
                    for sensor in client.Sensor():
                        name = (getattr(sensor, "Name", "") or "").lower()
                        sensor_type = getattr(sensor, "SensorType", "")
                        value = getattr(sensor, "Value", None)

                        if value is None or sensor_type != "Temperature":
                            continue

                        value = float(value)
                        if cpu_temp is None and "cpu" in name:
                            cpu_temp = value
                        elif gpu_temp is None and any(
                            token in name for token in ("gpu", "nvidia", "radeon")
                        ):
                            gpu_temp = value

                    if cpu_temp is not None and gpu_temp is not None:
                        break
                except Exception:
                    continue
        except Exception:
            pass

    # NVML hanya untuk GPU NVIDIA.
    try:
        import pynvml

        pynvml.nvmlInit()
        handle = pynvml.nvmlDeviceGetHandleByIndex(0)

        if gpu_temp is None:
            gpu_temp = float(
                pynvml.nvmlDeviceGetTemperature(
                    handle, pynvml.NVML_TEMPERATURE_GPU
                )
            )

        gpu_usage = float(pynvml.nvmlDeviceGetUtilizationRates(handle).gpu)

        try:
            gpu_name = pynvml.nvmlDeviceGetName(handle)
            if isinstance(gpu_name, bytes):
                gpu_name = gpu_name.decode("utf-8", errors="replace")
        except Exception:
            pass
    except Exception:
        pass

    return cpu_temp, gpu_temp, gpu_usage, gpu_name


