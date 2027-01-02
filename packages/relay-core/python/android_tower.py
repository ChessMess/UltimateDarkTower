# /// script
# requires-python = ">=3.10"
# dependencies = ["bumble[android]==0.0.236"]
# ///
"""The tower's Bluetooth radio, inside the Android emulator. AndroidTower (androidTower.ts) runs this.

It only carries bytes; the relay decides every reply. One JSON object per line:
  stdout: {"event": "ready" | "connected" | "subscribed" | "unsubscribed" | "disconnected"}
          {"event": "command", "hex": "..."}
  stdin:  {"notify": "<hex>"}; end of input stops it, so it can't outlive the relay.

argv[1] is JSON: {"name", "service", "write", "notify", "info": {"2a29": "..."}, "transport"}
"""

import asyncio
import json
import os
import sys
import threading

os.environ.setdefault("GRPC_VERBOSITY", "ERROR")  # before bumble loads gRPC

from bumble.core import UUID, AdvertisingData
from bumble.device import Device
from bumble.gatt import Characteristic, CharacteristicValue, Service
from bumble.hci import Address
from bumble.transport import open_transport


def emit(event, **fields):
    print(json.dumps({"event": event, **fields}), flush=True)


async def main(config):
    loop = asyncio.get_running_loop()
    outgoing = asyncio.Queue()

    def read_stdin():  # a thread, because asyncio can't read a stdin pipe on Windows
        for line in sys.stdin:
            loop.call_soon_threadsafe(outgoing.put_nowait, bytes.fromhex(json.loads(line)["notify"]))
        loop.call_soon_threadsafe(outgoing.put_nowait, None)

    try:
        transport = await open_transport(config["transport"])
    except Exception as error:  # no emulator: one line, not a traceback
        raise SystemExit(str(error)) from None

    async with transport as hci:
        device = Device.with_hci(config["name"], Address("F0:DA:27:0E:00:01"), hci.source, hci.sink)
        props = Characteristic.Properties
        state = Characteristic(config["notify"], props.NOTIFY, Characteristic.READABLE)
        command = Characteristic(
            config["write"],
            props.WRITE | props.WRITE_WITHOUT_RESPONSE,
            Characteristic.WRITEABLE,
            CharacteristicValue(write=lambda _connection, value: emit("command", hex=bytes(value).hex())),
        )
        info = [
            Characteristic(UUID(k), props.READ, Characteristic.READABLE, v.encode())
            for k, v in config["info"].items()
        ]
        device.add_services([Service(config["service"], [command, state]), Service(UUID("180A"), info)])
        state.on(
            "subscription",
            lambda _connection, notify, _indicate: emit("subscribed" if notify else "unsubscribed"),
        )

        def on_connection(connection):
            emit("connected")
            connection.on("disconnection", lambda _reason: emit("disconnected"))

        device.on("connection", on_connection)
        await device.power_on()
        await device.start_advertising(
            auto_restart=True,
            advertising_data=bytes(
                AdvertisingData(
                    [
                        (AdvertisingData.FLAGS, b"\x06"),
                        (AdvertisingData.COMPLETE_LOCAL_NAME, config["name"].encode()),
                    ]
                )
            ),
        )
        threading.Thread(target=read_stdin, daemon=True).start()
        emit("ready")

        async def send():
            while (packet := await outgoing.get()) is not None:
                await device.notify_subscribers(state, packet)

        # Whichever ends first: the relay closing stdin, or the emulator closing.
        sender = asyncio.ensure_future(send())
        closed = asyncio.ensure_future(hci.source.wait_for_termination())
        await asyncio.wait({sender, closed}, return_when=asyncio.FIRST_COMPLETED)
        if sender.done():
            sender.result()
        else:
            raise SystemExit("the Android emulator closed")


asyncio.run(main(json.loads(sys.argv[1])))
