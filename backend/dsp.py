import numpy as np
from scipy.signal import butter, sosfilt
from config import FS, BAND, ORDER, N_CHANS


def make_sos():
    return butter(ORDER, BAND, btype="band", fs=FS, output="sos")


class StreamingBandpass:
    """กรองทีละก้อนโดยจำสถานะ (zi) ของก้อนก่อนหน้า
    ผลลัพธ์เท่ากับกรองทั้งไฟล์รวดเดียวด้วย sosfilt (ไม่มองอนาคต)"""

    def __init__(self, n_chans=N_CHANS):
        self.sos = make_sos()
        self.zi = np.zeros((self.sos.shape[0], n_chans, 2))

    def __call__(self, chunk):                 # chunk: (n_chans, n_samples)
        out, self.zi = sosfilt(self.sos, chunk, axis=-1, zi=self.zi)
        return out