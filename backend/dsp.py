import numpy as np
from scipy.signal import butter, sosfilt
from config import FS, BAND, ORDER, N_CHANS


def make_sos(band=BAND, order=ORDER):
    return butter(order, band, btype="band", fs=FS, output="sos")


class StreamingBandpass:
    """กรองทีละก้อนโดยจำสถานะ (zi) ของก้อนก่อนหน้า
    ผลลัพธ์เท่ากับกรองทั้งไฟล์รวดเดียวด้วย sosfilt (ไม่มองอนาคต)"""

    def __init__(self, n_chans=N_CHANS, band=BAND, order=ORDER):
        self.sos = make_sos(band, order)
        self.zi = np.zeros((self.sos.shape[0], n_chans, 2))

    def __call__(self, chunk):                 # chunk: (n_chans, n_samples)
        out, self.zi = sosfilt(self.sos, chunk, axis=-1, zi=self.zi)
        return out


class StreamingFilterBank:
    """ตัวกรองหลายแบนด์ คืน (แบนด์, ช่อง, ตัวอย่าง)"""

    def __init__(self, bands, order):
        self.filters = [StreamingBandpass(band=b, order=order) for b in bands]

    def __call__(self, chunk):
        return np.stack([f(chunk) for f in self.filters])
