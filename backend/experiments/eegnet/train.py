import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import TensorDataset, DataLoader
from sklearn.model_selection import train_test_split
from braindecode.models import EEGNet
from bci_common import load_trials, N_CHANS

torch.manual_seed(42); np.random.seed(42)

X, y = load_trials("A01T.gdf")
print(f"✅ X: {X.shape}, y: {np.bincount(y)}")

X_tr, X_val, y_tr, y_val = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
model = EEGNet(n_chans=N_CHANS, n_outputs=4, n_times=X.shape[2],
               final_conv_length="auto").to(device)
opt = torch.optim.Adam(model.parameters(), lr=1e-3)
loss_fn = nn.CrossEntropyLoss()

dl = DataLoader(TensorDataset(torch.tensor(X_tr), torch.tensor(y_tr)),
                batch_size=16, shuffle=True)
Xv, yv = torch.tensor(X_val).to(device), torch.tensor(y_val).to(device)

best = 0.0
for ep in range(1, 101):
    model.train(); tot = cor = 0
    for xb, yb in dl:
        xb, yb = xb.to(device), yb.to(device)
        opt.zero_grad()
        out = model(xb)
        loss_fn(out, yb).backward()
        opt.step()
        tot += len(yb); cor += (out.argmax(1) == yb).sum().item()

    model.eval()
    with torch.no_grad():
        val_acc = (model(Xv).argmax(1) == yv).float().mean().item() * 100
    if val_acc > best:
        best = val_acc
        torch.save(model.state_dict(), "eegnet_bci_iv.pt")
    if ep % 10 == 0:
        print(f"Epoch {ep:3d} | train {100*cor/tot:.1f}% | val {val_acc:.1f}% | best {best:.1f}%")

print(f"✅ บันทึกโมเดลที่ val ดีที่สุด = {best:.1f}%")