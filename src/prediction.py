"""Inferensi model JST MLP yang telah dilatih dengan scikit-learn."""
from pathlib import Path
import numpy as np
import joblib

CLASS_NAMES = {0: 'NORMAL', 1: 'WASPADA', 2: 'OVERHEATING'}
MODEL_VERSION = 'SUHUIN-MLP-1.0'

class JSTPredictor:
    def __init__(self, model_path):
        model_path = Path(model_path)
        scaler_path = model_path.with_name('scaler.joblib')
        if not model_path.exists() or not scaler_path.exists():
            raise FileNotFoundError('Model JST belum tersedia. Jalankan: python train_model.py')
        self.model = joblib.load(model_path)
        self.scaler = joblib.load(scaler_path)

    def predict(self, cpu_temp, gpu_temp, cpu_usage, gpu_usage, ram_usage, safe_threshold=75.0):
        if cpu_temp is None:
            return {'status':'TIDAK TERSEDIA','confidence':0.0,'probabilities':{},'model_version':MODEL_VERSION,'note':'Sensor CPU tidak terbaca.'}
        gpu_was_imputed = gpu_temp is None
        # Model dilatih dengan 5 fitur. Jika sensor GPU tidak tersedia, CPU temperature
        # digunakan sebagai imputasi konservatif dan status imputasi dicatat.
        values = [float(cpu_temp), float(gpu_temp if gpu_temp is not None else cpu_temp),
                  float(cpu_usage), float(gpu_usage if gpu_usage is not None else 0), float(ram_usage)]
        x = self.scaler.transform(np.asarray([values], dtype=float))
        probabilities = self.model.predict_proba(x)[0]
        class_ids = list(self.model.classes_)
        probs = {CLASS_NAMES[int(class_id)]: float(prob) for class_id, prob in zip(class_ids, probabilities)}
        status = max(probs, key=probs.get)
        # Lapisan keselamatan berbasis ambang adalah pengaman operasional tambahan,
        # bukan pengganti keluaran JST. Suhu komponen dibandingkan terpisah.
        max_temp = max(float(cpu_temp), float(gpu_temp) if gpu_temp is not None else float(cpu_temp))
        if max_temp >= 90:
            status = 'OVERHEATING'
        elif max_temp >= safe_threshold and status == 'NORMAL':
            status = 'WASPADA'
        confidence = probs.get(status, max(probs.values())) * 100
        recommendations = {
          'NORMAL':['Suhu terpantau normal. Pastikan ventilasi laptop tidak tertutup.'],
          'WASPADA':['Kurangi beban kerja berat sementara.','Pastikan ventilasi laptop bersih dan tidak tertutup.'],
          'OVERHEATING':['Hentikan sementara aplikasi berat.','Letakkan laptop pada permukaan keras dan berventilasi.','Periksa kipas dan ventilasi; gunakan teknisi jika suhu tetap kritis.']
        }[status]
        throttling = 3 if max_temp >= 90 else 6 if max_temp >= 85 else 12 if max_temp >= safe_threshold else None
        return {
          'status':status,'confidence':round(confidence,1),
          'probabilities':{k:round(v,4) for k,v in probs.items()},
          'predicted_throttling_minutes':throttling,
          'recommendations':recommendations,'model_version':MODEL_VERSION,
          'gpu_temperature_imputed':gpu_was_imputed
        }
