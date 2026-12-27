import { type FormEvent, useEffect, useState } from 'react'
import type { Region } from '../sizes'
import { advice, degrees, findPlaces, type Place, skyName, type Weather, weatherAt } from '../weather'
import { Icon, messageOf } from './bits'

type Now = { state: 'none' | 'loading' | 'failed'; weather?: undefined } | { state: 'ready'; weather: Weather }

/** Today's weather at this place. It is looked up again when the person comes back to the app. */
export function useWeather(place?: Place): Now {
  const key = place && `${place.lat} ${place.lon}`
  const [found, setFound] = useState<{ key: string; weather?: Weather }>()
  useEffect(() => {
    if (!place || !key) return
    let gone = false
    const look = () => {
      if (document.hidden) return
      weatherAt(place).then((weather) => !gone && setFound({ key, weather }), () => !gone && setFound({ key }))
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', look)
    }
    // The key says everything that matters about the place.
  }, [key])
  if (!place) return { state: 'none' }
  if (found?.key !== key) return { state: 'loading' }
  return found?.weather ? { state: 'ready', weather: found.weather } : { state: 'failed' }
}

interface Props {
  place?: Place
  now: Now
  region: Region
  onSave: (place?: Place) => Promise<void>
}

/** The weather of today in one line, and below it the choice of the city. */
export function WeatherLine({ place, now, region, onSave }: Props) {
  const [open, setOpen] = useState(false)
  const { weather } = now
  return (
    <div className="weather" role="group" aria-label="Weather">
      <button className={place ? 'event' : 'quiet with'} aria-expanded={open} onClick={() => setOpen(!open)}>
        {!place ? (
          <><Icon name="sun" />Add your city for the weather</>
        ) : weather ? (
          <>
            <Icon name={weather.sky} />
            <span><b>{degrees(weather.high, region)} <span className="soft">{degrees(weather.low, region)}</span> {skyName(weather)}</b><span className="soft small">{place.name.split(',')[0]}. {advice(weather)}</span></span>
          </>
        ) : (
          <>
            <Icon name="cloud" />
            <span>{now.state === 'failed' ? 'No weather right now' : 'Looking up the weather…'}<span className="soft small">{place.name.split(',')[0]}</span></span>
          </>
        )}
      </button>
      {weather && !open && <a className="soft small" href="https://open-meteo.com/" target="_blank" rel="noreferrer">Weather data by Open-Meteo.com</a>}
      {open && <PlaceForm place={place} onSave={onSave} onClose={() => setOpen(false)} />}
    </div>
  )
}

function PlaceForm({ place, onSave, onClose }: { place?: Place; onSave: Props['onSave']; onClose: () => void }) {
  const [text, setText] = useState('')
  const [places, setPlaces] = useState<Place[]>()
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  async function run(job: () => Promise<unknown>, otherwise?: string) {
    setBusy(true)
    setProblem('')
    try {
      await job()
    } catch (e) {
      setProblem(otherwise ?? messageOf(e))
    }
    setBusy(false)
  }
  const choose = (p?: Place) => void run(async () => {
    await onSave(p)
    onClose()
  })
  function search(e: FormEvent) {
    e.preventDefault()
    if (text.trim().length < 2) return setProblem('Type the name of your city first.')
    void run(async () => setPlaces(await findPlaces(text.trim())), 'The weather service could not be reached. Try again later.')
  }

  return (
    <form className="box" onSubmit={search}>
      <label>
        Your city
        <input autoFocus maxLength={80} autoComplete="off" placeholder={place?.name ?? 'For example, Utrecht'} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {places && (places.length ? (
        <div className="wrap" role="group" aria-label="Which one is it?">
          {places.map((p) => <button key={p.name} type="button" className="chip" disabled={busy} onClick={() => choose(p)}>{p.name}</button>)}
        </div>
      ) : <p className="soft" role="status">Nothing found. Check the spelling, or try a larger city near you.</p>)}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <p className="soft small">Only you can see your city. The weather comes from <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a>, which gets the city you search for and its rough position, but not your name or account.</p>
      <div className="btns">
        <button type="button" className="quiet" onClick={onClose}>Cancel</button>
        {place && <button type="button" className="quiet" disabled={busy} onClick={() => choose()}>Remove my city</button>}
        <button className="main" disabled={busy}>{busy ? 'One moment…' : 'Search'}</button>
      </div>
    </form>
  )
}
