import { useEffect, useState } from 'react'
import type { BookingClient } from './api/bookings'
import { watchAvailability } from './api/availability'
import type { LiveAvailability } from './api/availability'

function SlotAvailability({ client, date, slot }: { client: BookingClient; date: string; slot: string }) {
  const [value, setValue] = useState<LiveAvailability>({ snapshot: null, connection: 'loading', error: null })
  useEffect(() => {
    const watch = watchAvailability(client, date, slot, setValue)
    return () => watch.stop()
  }, [client, date, slot])
  return <div className="mt-6 space-y-3">
    <p role="status">{value.connection === 'live' ? 'Live availability' : value.connection === 'loading' ? 'Loading seats…' : 'Reconnecting — availability may be delayed.'}</p>
    {value.error && <p role="alert">{value.error}</p>}
    {value.snapshot && !value.snapshot.booking_enabled && <p>Online booking is not available yet.</p>}
    <ul className="grid grid-cols-2 gap-2" aria-label="Seat availability">{value.snapshot?.seats.map((seat, index) => <li className="rounded border p-3" key={seat.seat_id}>Seat {index + 1}: {seat.state}</li>)}</ul>
  </div>
}
export default function AvailabilityView({ client }: { client: BookingClient }) {
  const [date, setDate] = useState('')
  const [slot, setSlot] = useState('12:00')
  return <section className="mt-8">
    <h2 className="text-2xl">Seat availability</h2>
    <p className="my-3">Choose a date and time in Sousse (Tunisia).</p>
    <div className="flex flex-wrap gap-4">
      <label>Date<input className="block rounded border bg-white p-2" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label>Time<input className="block rounded border bg-white p-2" type="time" step="1800" value={slot} onChange={(event) => setSlot(event.target.value)} /></label>
    </div>
    {date && slot && <SlotAvailability key={`${date}:${slot}`} client={client} date={date} slot={slot} />}
  </section>
}
