import { useState } from 'react'
import './App.css'

interface QueryData {
  response_format: string
  prompt: string
  model: string
}

interface HistoryItem {
  id: number
  url: string
  prompt: string
}

async function query(data: QueryData): Promise<string> {
  const token = import.meta.env.VITE_HF_API_TOKEN
  const response = await fetch(
    "https://router.huggingface.co/nscale/v1/images/generations",
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      body: JSON.stringify(data),
    }
  )

  if (!response.ok) {
    if (response.status === 503) throw new Error("Model is loading. Try again in a moment.")
    const err = await response.json().catch(() => ({}))
    throw new Error(err.error || `API error ${response.status}`)
  }

  const ct = response.headers.get("content-type") || ""
  if (ct.includes("application/json")) {
    const json = await response.json()
    if (json.data?.[0]?.b64_json) return `data:image/png;base64,${json.data[0].b64_json}`
    if (json.data?.[0]?.url) return json.data[0].url
    throw new Error("Unexpected response format")
  }
  return URL.createObjectURL(await response.blob())
}

export default function App() {
  const [prompt, setPrompt] = useState('')
  const [imageURL, setImageURL] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [lastPrompt, setLastPrompt] = useState('')

  const generate = async () => {
    if (!prompt.trim()) { setError('Enter a prompt first.'); return }
    setLoading(true); setError('')
    try {
      const url = await query({
        response_format: "b64_json",
        prompt,
        model: "stabilityai/stable-diffusion-xl-base-1.0",
      })
      setImageURL(url)
      setLastPrompt(prompt)
      setHistory(p => [{ id: Date.now(), url, prompt }, ...p].slice(0, 8))
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Generation failed.')
    } finally { setLoading(false) }
  }

  return (
    <div className="wrapper">
      <header className="hdr">
        <div className="badge">⚡ Stable Diffusion XL</div>
        <h1 className="title">Vision Studio</h1>
        <p className="subtitle">Turn words into stunning images with AI. Type a prompt and watch it come to life.</p>
      </header>

      <div className="card">
        <label className="lbl">Your Prompt</label>
        <div className="pbox">
          <textarea className="pta" placeholder='Describe your image… (e.g. "Astronaut riding a horse on Mars, cinematic, 8k")' value={prompt} onChange={e => setPrompt(e.target.value)} disabled={loading} rows={4} />
          <div className="pftr">
            <div className="tags">
              <span className="tag">Cinematic</span>
              <span className="tag">8K</span>
              <span className="tag">Detailed</span>
            </div>
            <span className="cc">{prompt.length}/500</span>
          </div>
        </div>

        <button className={`gbtn ${loading ? 'loading' : ''}`} onClick={generate} disabled={loading || !prompt.trim()}>
          {loading ? <><span className="spin" /> Generating…</> : <>
            <svg className="bico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            Generate Image
          </>}
        </button>

        {error && <div className="err">⚠️ {error}</div>}

        <div className="prev">
          <div className="plbl">{loading && <span className="ldot" />}{loading ? 'Generating…' : 'Output'}</div>
          <div className={`canvas ${loading ? 'cload' : ''}`}>
            {loading && <><div className="shim" /><div className="lctr"><div className="lspin" /><span className="ltxt">Synthesizing…</span><div className="pbar"><div className="pfill" /></div></div></>}
            {!loading && !imageURL && <div className="pholder"><svg className="phico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg><p>Your image will appear here</p></div>}
            {!loading && imageURL && <>
              <img className="gimg" src={imageURL} alt={lastPrompt} />
              <div className="iovl">
                <p className="oprm">"{lastPrompt}"</p>
                <div className="oact">
                  <a className="obtn" href={imageURL} download={`vision-${Date.now()}.png`}>Download</a>
                  <button className="obtn" onClick={() => setPrompt(lastPrompt)}>Regenerate</button>
                </div>
              </div>
            </>}
          </div>
        </div>

        {history.length > 1 && <div className="hsec"><div className="stitle">Recent</div><div className="hgrid">{history.slice(1).map(h => <div key={h.id} className="hthumb" onClick={() => { setImageURL(h.url); setLastPrompt(h.prompt) }}><img src={h.url} alt={h.prompt} /></div>)}</div></div>}
      </div>

      <footer className="ftr">Powered by <a href="https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0" target="_blank" rel="noreferrer">Stable Diffusion XL</a> · Built with React + Vite</footer>
    </div>
  )
}
