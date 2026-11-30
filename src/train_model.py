"""Melatih JST MLP dari dataset berlabel dan menyimpan model serta scaler."""
from pathlib import Path
import csv
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
import joblib

ROOT=Path(__file__).resolve().parent
DATA=ROOT/'dataset'/'training_data.csv'
MODEL_DIR=ROOT/'model'
FEATURES=['cpu_temp','gpu_temp','cpu_usage','gpu_usage','ram_usage']
LABELS={'NORMAL':0,'WASPADA':1,'OVERHEATING':2}

def main():
    x_rows=[]; y_rows=[]
    with DATA.open(newline='',encoding='utf-8-sig') as f:
        for row in csv.DictReader(f):
            label=row['label'].strip().upper()
            if label not in LABELS: continue
            x_rows.append([float(row[k]) for k in FEATURES]); y_rows.append(LABELS[label])
    X=np.asarray(x_rows,dtype=float); y=np.asarray(y_rows,dtype=int)
    if len(X)<15 or len(set(y))<3: raise SystemExit('Dataset harus berisi minimal 15 baris dan ketiga kelas label.')
    X_train,X_test,y_train,y_test=train_test_split(X,y,test_size=0.25,random_state=42,stratify=y)
    scaler=StandardScaler(); X_train_s=scaler.fit_transform(X_train); X_test_s=scaler.transform(X_test)
    model=MLPClassifier(hidden_layer_sizes=(16,8),activation='relu',solver='adam',max_iter=2500,random_state=42,early_stopping=False)
    model.fit(X_train_s,y_train)
    pred=model.predict(X_test_s)
    print(f'Sampel: {len(X)} | Akurasi uji: {accuracy_score(y_test,pred)*100:.2f}%')
    print(classification_report(y_test,pred,target_names=['NORMAL','WASPADA','OVERHEATING'],zero_division=0))
    print('Confusion matrix:\n',confusion_matrix(y_test,pred))
    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(model,MODEL_DIR/'mlp_model.joblib'); joblib.dump(scaler,MODEL_DIR/'scaler.joblib')
    print(f'Model disimpan di {MODEL_DIR}. Evaluasi ini hanya mencerminkan dataset yang dipakai; validasi dengan data laptop nyata tetap diperlukan.')

if __name__=='__main__': main()
