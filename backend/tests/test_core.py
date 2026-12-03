"""Unit test ส่วนที่พังเงียบได้ (ไม่ต้องมี dataset หรือโมเดล)

รันจาก backend/:  python -m unittest discover -s tests
"""
import asyncio
import sys
import unittest
from pathlib import Path
import numpy as np
from fastapi import HTTPException
from scipy.signal import sosfilt

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
from config import CHUNK, N_CHANS
from decoder import KEEP, RollingBuffer
from demo import DemoPlayer
from dsp import StreamingBandpass, make_sos
from fbmodel import _inv_sqrt, riemannian_mean, tangent_space

rng = np.random.default_rng(0)


def random_spd(n):
    a = rng.normal(size=(n, N_CHANS, 3 * N_CHANS))
    return a @ a.transpose(0, 2, 1) / a.shape[2]


class TestFilter(unittest.TestCase):
    def test_chunked_equals_whole(self):
        x = rng.normal(size=(N_CHANS, 1000))
        f = StreamingBandpass()
        parts = [f(x[:, i:i + CHUNK]) for i in range(0, 1000, CHUNK)]
        np.testing.assert_allclose(np.concatenate(parts, axis=1),
                                   sosfilt(make_sos(), x, axis=-1), atol=1e-12)

    def test_causal(self):
        x = rng.normal(size=(N_CHANS, 500))
        y = x.copy()
        y[:, 300:] += 100                        # เปลี่ยนอนาคต
        np.testing.assert_array_equal(StreamingBandpass()(x)[:, :300],
                                      StreamingBandpass()(y)[:, :300])


class TestRollingBuffer(unittest.TestCase):
    def setUp(self):
        self.x = np.arange(KEEP + 500.0)[None]
        self.buf = RollingBuffer((1,))
        for i in range(0, self.x.shape[1], CHUNK):
            self.buf.append(self.x[:, i:i + CHUNK])

    def test_window_uses_stream_index(self):
        np.testing.assert_array_equal(self.buf.window(1000, 501), self.x[:, 1000:1501])

    def test_rejects_dropped_and_future_data(self):
        for start in (0, self.buf.total - 100):
            with self.assertRaises(IndexError):
                self.buf.window(start, 501)


class TestRiemann(unittest.TestCase):
    def test_mean_is_affine_invariant(self):
        C, W = random_spd(10), rng.normal(size=(N_CHANS, N_CHANS))
        np.testing.assert_allclose(riemannian_mean(W @ C @ W.T),
                                   W @ riemannian_mean(C) @ W.T, rtol=1e-3, atol=1e-3)

    def test_mean_maps_to_origin(self):
        M = random_spd(1)
        np.testing.assert_allclose(tangent_space(M, _inv_sqrt(M[0])), 0, atol=1e-9)


class TestServer(unittest.TestCase):
    def test_reply_ignores_garbage(self):
        for text in ("", "{", "[]", "1", '{"type":"x"}'):
            self.assertIsNone(asyncio.run(server.reply(text)))
        self.assertEqual(asyncio.run(server.reply('{"type":"ping"}')), {"type": "pong"})

    def test_report_rejects_bad_subject(self):
        for subject in ("A10", "A00", "..", "A01x"):
            with self.assertRaises(HTTPException):
                server.report(subject)

    def test_player_rejects_bad_request(self):
        player = DemoPlayer(lambda *a: None)
        for subject, speed in (("A10", 1), (["A01"], 1), (None, 1), ("A01", 999), ("A01", [1])):
            reason = asyncio.run(player.start(subject, speed, lambda: False))
            self.assertIsNotNone(reason)
            self.assertFalse(player.running)


if __name__ == "__main__":
    unittest.main()
