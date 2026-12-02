import numpy as np
import torch
from braindecode.models import EEGNet
from bci_common import load_trials, N_CHANS, CLASSES

GDF, MAT = "A01E.gdf", "A01E.mat"      # ชุดทดสอบ (ไม่เคยเห็นตอนเทรน)

X, y = load_trials(GDF, MAT)
print(f"🔪 {len(X)} trials | shape {X.shape}")

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = EEGNet(n_chans=N_CHANS, n_outputs=4, n_times=X.shape[2],
               final_conv_length="auto").to(device)
model.load_state_dict(torch.load("eegnet_bci_iv.pt", map_location=device, weights_only=True))
model.eval()

with torch.no_grad():
    pred = np.concatenate([
        model(torch.tensor(X[i:i+64]).to(device)).argmax(1).cpu().numpy()
        for i in range(0, len(X), 64)
    ])

acc = (pred == y).mean() * 100
print(f"\n🏆 {int((pred == y).sum())}/{len(y)} = {acc:.2f}%")

cm = np.zeros((4, 4), int)
for t, p in zip(y, pred):
    cm[t, p] += 1
print("\nConfusion matrix (แถว=เฉลย, คอลัมน์=ทาย)\n", cm)
for c in range(4):
    print(f"  {CLASSES[c]:<16}: {cm[c, c]}/{cm[c].sum()} = {cm[c, c]/cm[c].sum()*100:.1f}%")