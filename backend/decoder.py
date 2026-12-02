"""ตัวถอดรหัสแบบสตรีม: กรองทีละก้อน เก็บบัฟเฟอร์ล่าสุด แล้วทำนายหน้าต่างที่ขอ"""
import numpy as np
import joblib
from config import (FS, N_CHANS, MODEL_PATH, FB_BANDS, CSP_ORDER, TS_ORDER, TO_UV, model_path)
from dsp import StreamingBandpass, StreamingFilterBank

KEEP = 6 * FS            # เก็บ 6 วินาทีล่าสุด (ต้องการย้อนหลังไม่เกิน ~3.1 วินาทีหลัง cue)


class RollingBuffer:
    """เก็บตัวอย่างล่าสุดตามแกนท้าย อ้างตำแหน่งด้วยดัชนีนับจากต้นสตรีม"""

    def __init__(self, shape):
        self.data = np.zeros((*shape, 0))
        self.offset = 0

    @property
    def total(self):
        return self.offset + self.data.shape[-1]

    def append(self, x):
        self.data = np.concatenate([self.data, x], axis=-1)
        drop = self.data.shape[-1] - KEEP
        if drop > 0:
            self.data, self.offset = self.data[..., drop:], self.offset + drop

    def window(self, start, length):
        i = start - self.offset
        if i < 0 or i + length > self.data.shape[-1]:
            raise IndexError(f"หน้าต่าง {start}..{start + length} อยู่นอกบัฟเฟอร์ "
                             f"{self.offset}..{self.total}")
        return self.data[..., i:i + length]


class EnsembleDecoder:
    name = "FBCSP + Riemannian TS (shrinkage LDA)"

    def __init__(self, subject):
        self.model = joblib.load(model_path(subject))
        self.csp_bank = StreamingFilterBank(FB_BANDS, CSP_ORDER)
        self.ts_bank = StreamingFilterBank(FB_BANDS, TS_ORDER)
        self.buf = RollingBuffer((2, len(FB_BANDS), N_CHANS))

    def push(self, x_volts):
        x = x_volts * TO_UV
        self.buf.append(np.stack([self.csp_bank(x), self.ts_bank(x)]))

    def predict_proba(self, start, length):
        csp_win, ts_win = self.buf.window(start, length)
        return self.model.predict_proba_window(csp_win, ts_win)


class CspLdaDecoder:
    """โมเดลเดิม (A01 เท่านั้น) เก็บไว้เป็น baseline และตรวจว่าแก้ระบบแล้วผลไม่เปลี่ยน"""
    name = "CSP + LDA (baseline)"

    def __init__(self, subject):
        if subject != "A01":
            raise ValueError("baseline CSP+LDA มีเฉพาะ A01")
        self.model = joblib.load(MODEL_PATH)
        self.filt = StreamingBandpass()
        self.buf = RollingBuffer((N_CHANS,))

    def push(self, x_volts):
        self.buf.append(self.filt(x_volts))

    def predict_proba(self, start, length):
        return self.model.predict_proba(self.buf.window(start, length)[None])[0]


DECODERS = {"ensemble": EnsembleDecoder, "csp_lda": CspLdaDecoder}
