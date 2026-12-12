"""Contract tests with in-memory GATT. No Bluetooth radio is accessed."""
import asyncio
import io
import json
import sys
import unittest
from contextlib import redirect_stdout
from types import SimpleNamespace
from unittest.mock import patch
from pathlib import Path
import importlib.util

ID = '00:11:22:33:44:55'
device = SimpleNamespace(address=ID, name='GATT-DEMO')
advert = SimpleNamespace(local_name=None, service_uuids=['2022'])


class Scanner:
    @staticmethod
    async def discover(**options):
        return {ID: (device, advert)}

    @staticmethod
    async def find_device_by_address(address, **options):
        return device if address == ID else None


class Client:
    missing = False
    writes = []

    def __init__(self, dev, **kwargs):
        self.is_connected = False
        self.tx = SimpleNamespace(uuid=ble.uuid('fff3'), properties=['write', 'write-without-response'])
        self.rx = SimpleNamespace(uuid=ble.uuid('fff4'), properties=['notify'])
        self.services = self

    def get_service(self, uuid):
        return self if uuid == ble.uuid('fff0') else None

    def get_characteristic(self, uuid):
        return None if self.missing else self.tx if uuid == self.tx.uuid else self.rx

    def __iter__(self):
        yield SimpleNamespace(uuid=ble.uuid('fff0'), characteristics=[self.tx, self.rx])

    async def connect(self):
        self.is_connected = True

    async def start_notify(self, rx, callback):
        assert rx == self.rx
        callback(rx, b'\x01\x02')

    async def write_gatt_char(self, tx, data, response):
        assert self.is_connected and tx == self.tx
        self.writes.append((data.hex(), response))

    async def disconnect(self):
        self.is_connected = False


spec = importlib.util.spec_from_file_location('ble', Path(__file__).resolve().parents[1] / 'desktop/ble.py')
ble = importlib.util.module_from_spec(spec)
with patch.dict(sys.modules, bleak=SimpleNamespace(BleakClient=Client, BleakScanner=Scanner)):
    spec.loader.exec_module(ble)


def exchange(*commands):
    stream = io.StringIO(''.join(json.dumps(command) + '\n' for command in commands))
    with patch('sys.stdin', stream), redirect_stdout(io.StringIO()) as out:
        asyncio.run(ble.run())
    return [json.loads(line) for line in out.getvalue().splitlines()]


class Tests(unittest.TestCase):
    def test_roundtrip(self):
        Client.writes.clear()
        cmd = dict(op='write', hex='BC0502006455')
        result = exchange(dict(op='scan'), dict(op='connect', id=ID), cmd,
                          dict(cmd, mode='write'), dict(op='close'), cmd)
        self.assertEqual(result[0]['result'][0]['id'], ID)
        self.assertEqual(result[1]['rx'], '0102')
        self.assertEqual(result[2]['result'][0]['chars'][0]['uuid'], ble.uuid('fff3'))
        self.assertEqual(Client.writes, [('bc0502006455', False), ('bc0502006455', True)])
        self.assertIn('error', result[-1])

    def test_missing(self):
        with patch.object(Client, 'missing', True):
            self.assertIn('FFF3', exchange(dict(op='connect', id=ID))[0]['error'])

    def test_offline(self):
        self.assertIn('unavailable', exchange(dict(op='connect', id='missing'))[0]['error'])


if __name__ == '__main__':
    unittest.main()
