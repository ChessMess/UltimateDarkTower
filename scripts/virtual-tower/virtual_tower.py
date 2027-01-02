"""A virtual Dark Tower on the Android emulator's virtual Bluetooth radio, to run the official app
without a tower or Bluetooth hardware. Loosely follows packages/relay-core's TowerEmulator.

Setup and use: README.md next to this file.
"""
import asyncio
import pathlib
import sys
import time

from bumble.att import Attribute
from bumble.core import UUID, AdvertisingData
from bumble.device import Device
from bumble.gatt import Characteristic, CharacteristicValue, Service
from bumble.hci import Address
from bumble.transport import open_transport

NAME = "ReturnToDarkTower"
UART = "6E400001-B5A3-F393-E0A9-E50E24DCCA9E"
COMMAND = "6E400002-B5A3-F393-E0A9-E50E24DCCA9E"  # app writes
STATE = "6E400003-B5A3-F393-E0A9-E50E24DCCA9E"  # tower notifies
DEVICE_INFO = {  # upstream's DEFAULT_DEVICE_INFO
    "2A29": "Restoration Games LLC",
    "2A24": "ReturnToDarkTower",
    "2A27": "1.11",
    "2A26": "79556657694099f3ca293f534b9cc5b55bfeaa31",
    "2A28": "1.0.0",
}


def log(*parts):
    print(time.strftime("%H:%M:%S"), *parts, flush=True)
SKULL_FILE = pathlib.Path(__file__).parent / "drop-skull"
# A tower-state reply with all three drums calibrated at position 0.
CALIBRATED = bytes([0x00, 0x10, 0x42]) + bytes(17)


async def main():
    async with await open_transport(sys.argv[1] if len(sys.argv) > 1 else "android-netsim") as hci:
        device = Device.with_hci(NAME, Address("F0:F1:F2:F3:F4:F5"), hci.source, hci.sink)

        async def notify(data):
            log("notify ", data.hex())
            await device.notify_subscribers(state, data)

        last = bytearray(CALIBRATED)  # the latest state, without the skull count
        skulls = 0  # kept apart, so a reply that is still waiting can't send an old count

        async def notify_state(data):
            await notify(data[:16] + skulls.to_bytes(2, "big") + data[18:])

        def reply_later(delay, data):
            last[:] = data
            asyncio.get_running_loop().call_later(delay, lambda: asyncio.ensure_future(notify_state(data)))

        def on_command(connection, data):
            nonlocal skulls
            log("command", data.hex())
            if data[:1] == b"\x03":  # reset the skull count
                skulls = 0
                return
            if data[:1] == b"\x04":  # calibrate
                reply_later(3, CALIBRATED)
                return
            if len(data) != 20:
                return
            skulls = int.from_bytes(data[16:18], "big")  # a state command sets the count, as on the tower
            reply = bytearray(data)
            reply[0] = reply[15] = reply[19] = 0  # tower state, audio done, light sequence done
            delay = 1.6 if data[19] else 0.01
            reply_later(delay, bytes(reply))

        command = Characteristic(
            COMMAND,
            Characteristic.Properties.WRITE | Characteristic.Properties.WRITE_WITHOUT_RESPONSE,
            Attribute.WRITEABLE,
            CharacteristicValue(write=on_command),
        )
        state = Characteristic(STATE, Characteristic.Properties.NOTIFY, Attribute.READABLE, bytes(20))

        def on_subscription(connection, notify_enabled, indicate_enabled):
            log("subscribed" if notify_enabled else "unsubscribed")
            if notify_enabled:
                asyncio.ensure_future(notify(bytes([0x07, 0x00, 0x00, 0x0C, 0x10])))  # first heartbeat

        state.on("subscription", on_subscription)

        def device_info(uuid, value):
            def read(connection):
                log("read   ", uuid, value)
                return value.encode()

            return Characteristic(UUID(uuid), Characteristic.Properties.READ, Attribute.READABLE,
                                  CharacteristicValue(read=read))

        device.add_services([
            Service(UART, [command, state]),
            Service(UUID("180A"), [device_info(u, v) for u, v in DEVICE_INFO.items()]),
        ])

        def on_connection(connection):
            log("connected", connection.peer_address)
            connection.on("disconnection", lambda reason: log("disconnected", reason))

        device.on("connection", on_connection)

        await device.power_on()
        await device.start_advertising(
            auto_restart=True,
            advertising_data=bytes(AdvertisingData([
                (AdvertisingData.FLAGS, bytes([0x06])),
                (AdvertisingData.COMPLETE_LOCAL_NAME, NAME.encode()),
            ])),
            scan_response_data=bytes(AdvertisingData([
                (AdvertisingData.COMPLETE_LIST_OF_128_BIT_SERVICE_CLASS_UUIDS, bytes(UUID(UART))),
            ])),
        )
        log("advertising as", NAME)
        while True:
            await asyncio.sleep(0.5)
            if SKULL_FILE.exists():
                SKULL_FILE.unlink()
                skulls = (skulls + 1) & 0xFFFF
                log("skull dropped")
                await notify_state(bytes(last))


if __name__ == "__main__":
    asyncio.run(main())
