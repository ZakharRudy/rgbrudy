"""One asyncio loop owns the WinRT objects. One JSON request at a time."""
import asyncio
import json
import sys
from bleak import BleakClient, BleakScanner


def emit(**event):
    print(json.dumps(event), flush=True)


def uuid(short):
    return f"0000{short}-0000-1000-8000-00805f9b34fb"


async def run():
    client = None
    devices = {}
    loop = asyncio.get_running_loop()

    async def close():
        nonlocal client
        old, client = client, None
        if old:
            await asyncio.wait_for(old.disconnect(), 6)

    def lost(sender):
        if client is sender:
            emit(lost=True)

    try:
        while line := await loop.run_in_executor(None, sys.stdin.readline):
            op = None
            try:
                req = json.loads(line)
                op = req["op"]
                if op == "scan":
                    devices = await BleakScanner.discover(timeout=5, return_adv=True)
                    emit(result=[dict(id=d.address, name=a.local_name or d.name or "?",
                                      services=a.service_uuids) for d, a in devices.values()])
                elif op == "close":
                    await close()
                    emit(result=True)
                elif op == "connect":
                    await close()
                    address = req["id"]
                    device = devices[address][0] if address in devices else await BleakScanner.find_device_by_address(address, timeout=6)
                    if not device:
                        raise ConnectionError("Device unavailable")
                    client = BleakClient(device, disconnected_callback=lost, winrt={"use_cached_services": False})
                    await asyncio.wait_for(client.connect(), 15)
                    svc = client.services.get_service(uuid("fff0"))
                    tx = svc and svc.get_characteristic(uuid("fff3"))
                    rx = svc and svc.get_characteristic(uuid("fff4"))
                    if not tx or not rx or not {"write", "write-without-response"}.intersection(tx.properties):
                        raise ConnectionError("MR Star FFF0/FFF3/FFF4 unavailable")
                    await asyncio.wait_for(client.start_notify(rx, lambda _, data: emit(rx=data.hex())), 5)
                    if not client.is_connected:
                        raise ConnectionError("Disconnected")
                    emit(result=[dict(uuid=s.uuid, chars=[dict(uuid=c.uuid, props=c.properties)
                         for c in s.characteristics]) for s in client.services])
                elif op == "write" and client and client.is_connected:
                    mode = req.get("mode", "auto")
                    response = "write-without-response" not in tx.properties if mode == "auto" else mode == "write"
                    if ("write" if response else "write-without-response") not in tx.properties:
                        raise ValueError("Unsupported write mode")
                    await asyncio.wait_for(client.write_gatt_char(tx, bytes.fromhex(req["hex"]), response=response), 3)
                    emit(result=True)
                else:
                    raise ConnectionError("Disconnected")
            except Exception as exc:
                if op in ("connect", "write"):
                    devices.clear()
                    try:
                        await close()
                    except Exception:
                        pass
                emit(error=repr(exc))
    finally:
        await close()


if __name__ == "__main__":
    asyncio.run(run())
