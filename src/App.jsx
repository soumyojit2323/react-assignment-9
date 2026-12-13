import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import './App.css'

const API = axios.create({ baseURL: 'http://localhost:3001' })
const emptyBlog = {
  title: '',
  author: '',
  category: 'Design',
  date: new Date().toISOString().slice(0, 10),
  content: '',
  imageUrl: '',
  videoUrl: '',
}
const categories = ['Design', 'Technology', 'Travel', 'Lifestyle', 'Culture']
const countWords = (text) => (text.trim().match(/\S+/g) || []).length
const sortByDate = (blogs) => [...blogs].sort((a, b) => new Date(b.date) - new Date(a.date))

function getVideoEmbed(url) {
  try {
    const parsed = new URL(url)
    if (parsed.hostname === 'youtu.be') return `https://www.youtube-nocookie.com/embed/${parsed.pathname.slice(1)}`
    if (parsed.hostname.endsWith('youtube.com')) {
      const id = parsed.searchParams.get('v') || parsed.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1]
      if (id) return `https://www.youtube-nocookie.com/embed/${id}`
    }
  } catch {
    return null
  }
  return null
}

function Video({ url }) {
  if (!url) return null
  const embedUrl = getVideoEmbed(url)
  if (embedUrl) {
    return <div className="video-frame"><iframe src={embedUrl} title="Blog video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>
  }
  if (/\.(mp4|webm|ogg)(?:$|[?#])/i.test(url)) {
    return <video className="blog-video" src={url} controls preload="metadata">Your browser does not support embedded video.</video>
  }
  return <a className="video-link" href={url} target="_blank" rel="noreferrer">Watch the related video ↗</a>
}

function BlogForm({ initialBlog, onClose, onSave, saving }) {
  const [form, setForm] = useState(initialBlog || emptyBlog)
  const [formError, setFormError] = useState('')
  const wordCount = countWords(form.content)

  function updateField(event) {
    const { name, value } = event.target
    if (name === 'content' && countWords(value) > 1000) {
      setForm((current) => ({ ...current, content: value.trim().match(/\S+/g).slice(0, 1000).join(' ') }))
      return
    }
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (wordCount > 1000) {
      setFormError('Blog content must be 1000 words or fewer.')
      return
    }
    if (!form.title.trim() || !form.author.trim() || !form.content.trim()) {
      setFormError('Please add a title, author, and blog content.')
      return
    }
    setFormError('')
    try {
      await onSave({ ...form, title: form.title.trim(), author: form.author.trim(), content: form.content.trim() })
    } catch (requestError) {
      setFormError(`Couldn't save your story. ${requestError.message}`)
    }
  }

  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog form-dialog" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <div className="dialog-heading">
          <div>
            <span className="eyebrow">{initialBlog ? 'MAKE IT EVEN BETTER' : 'SHARE YOUR PERSPECTIVE'}</span>
            <h2 id="form-title">{initialBlog ? 'Edit your story' : 'Write a new story'}</h2>
          </div>
          <button className="icon-button" type="button" aria-label="Close form" onClick={onClose}>×</button>
        </div>
        <form className="blog-form" onSubmit={handleSubmit}>
          <label>Title<input name="title" value={form.title} onChange={updateField} placeholder="A thoughtful title for your story" maxLength="140" required /></label>
          <div className="form-row">
            <label>Author<input name="author" value={form.author} onChange={updateField} placeholder="Your name" maxLength="80" required /></label>
            <label>Category<select name="category" value={form.category} onChange={updateField}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
            <label>Date<input name="date" type="date" value={form.date} onChange={updateField} required /></label>
          </div>
          <label>Blog content
            <textarea name="content" value={form.content} onChange={updateField} placeholder="Start with the idea you can't stop thinking about..." rows="8" required />
            <span className={`word-counter ${wordCount >= 1000 ? 'at-limit' : ''}`}>{wordCount} / 1000 words</span>
          </label>
          <label>Cover image URL <span className="optional">Optional</span><input name="imageUrl" type="url" value={form.imageUrl} onChange={updateField} placeholder="https://example.com/image.jpg" /></label>
          <label>Video URL <span className="optional">Optional · YouTube or MP4</span><input name="videoUrl" type="url" value={form.videoUrl} onChange={updateField} placeholder="https://youtube.com/watch?v=..." /></label>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="form-actions"><button className="button button-quiet" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit" disabled={saving || wordCount > 1000}>{saving ? 'Saving…' : initialBlog ? 'Save changes' : 'Publish story'}</button></div>
        </form>
      </section>
    </div>
  )
}

function BlogReader({ blog, loading, error, onClose, onEdit, onDelete }) {
  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <article className="dialog reader-dialog" role="dialog" aria-modal="true" aria-labelledby="reader-title">
        <div className="reader-toolbar">
          <span className="eyebrow">THE SUNDAY EDITION · {blog.category?.toUpperCase()}</span>
          <button className="icon-button" type="button" aria-label="Close article" onClick={onClose}>×</button>
        </div>
        {loading ? <div className="reader-loading" role="status">Opening your story…</div> : <>
          {blog.imageUrl && <img className="reader-image" src={blog.imageUrl} alt="" />}
          <div className="reader-copy">
            <span className="category-pill">{blog.category || 'Stories'}</span>
            <h2 id="reader-title">{blog.title}</h2>
            <p className="reader-byline">By {blog.author} <span>·</span> {new Date(`${blog.date}T12:00:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
            <div className="reader-content">{blog.content.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
            <Video url={blog.videoUrl} />
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="reader-actions"><button className="button button-quiet" type="button" onClick={() => onEdit(blog)}>Edit story</button><button className="button button-danger" type="button" onClick={() => onDelete(blog)}>Delete story</button></div>
          </div>
        </>}
      </article>
    </div>
  )
}

function App() {
  const [blogs, setBlogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState(null)
  const [saving, setSaving] = useState(false)

  const loadBlogs = useCallback(async () => {
    try {
      const response = await API.get('/blogs')
      setBlogs(sortByDate(response.data))
      setError('')
    } catch (requestError) {
      setError(`Couldn't connect to the blog server. Make sure JSON Server is running on port 3001. ${requestError.message}`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    API.get('/blogs')
      .then((response) => {
        if (active) {
          setBlogs(sortByDate(response.data))
          setError('')
        }
      })
      .catch((requestError) => {
        if (active) setError(`Couldn't connect to the blog server. Make sure JSON Server is running on port 3001. ${requestError.message}`)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const visibleBlogs = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return blogs
    return blogs.filter((blog) => [blog.title, blog.content, blog.author].some((value) => value?.toLowerCase().includes(query)))
  }, [blogs, search])

  async function saveBlog(blog) {
    setSaving(true)
    try {
      if (modal.type === 'edit') await API.put(`/blogs/${modal.blog.id}`, blog)
      else await API.post('/blogs', blog)
      setModal(null)
      setLoading(true)
      await loadBlogs()
    } catch (requestError) {
      setError(`Couldn't save your story. ${requestError.message}`)
      throw requestError
    } finally {
      setSaving(false)
    }
  }

  async function openReader(blog) {
    setError('')
    setModal({ type: 'reader', blog, loading: true })
    try {
      const response = await API.get(`/blogs/${blog.id}`)
      setModal((current) => current?.type === 'reader' && current.blog.id === blog.id
        ? { type: 'reader', blog: response.data, loading: false }
        : current)
    } catch (requestError) {
      setError(`Couldn't load this story. ${requestError.message}`)
      setModal((current) => current?.type === 'reader' && current.blog.id === blog.id ? null : current)
    }
  }

  async function deleteBlog(blog) {
    if (!window.confirm(`Delete “${blog.title}”? This action cannot be undone.`)) return
    try {
      await API.delete(`/blogs/${blog.id}`)
      setModal(null)
      setLoading(true)
      await loadBlogs()
    } catch (requestError) {
      setError(`Couldn't delete this story. ${requestError.message}`)
    }
  }

  function editBlog(blog) {
    setModal({ type: 'edit', blog })
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="#" aria-label="Commonplace home"><span className="wordmark-icon">c.</span> commonplace<span className="wordmark-dot">.</span></a>
        <nav className="top-nav"><a className="nav-active" href="#stories">Stories</a><a href="#about">About</a></nav>
        <button className="button button-primary top-write" type="button" onClick={() => setModal({ type: 'create' })}><span>＋</span> Write a story</button>
      </header>

      <main>
        <section className="hero">
          <div className="hero-mark">A PLACE FOR THE THINGS<br />WORTH SHARING.</div>
          <span className="hero-kicker">INDEPENDENT STORIES, COLLECTED DAILY</span>
          <h1>Ideas worth<br /><em>staying for.</em></h1>
          <p>A little corner of the internet for curious minds.<br className="desktop-break" /> Read slowly. Think deeply. Come back often.</p>
          <a className="scroll-cue" href="#stories">SCROLL TO EXPLORE <span>↓</span></a>
          <div className="hero-side-note">ISSUE NO. 09 <span>✳</span> EST. 2024</div>
        </section>

        <section className="stories-section" id="stories">
          <div className="section-heading">
            <div><span className="eyebrow">THE LATEST FROM OUR NOTEBOOKS</span><h2>Freshly written<span className="heading-period">.</span></h2></div>
            <div className="story-tools"><label className="search-box"><span aria-hidden="true">⌕</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a story..." aria-label="Search stories by title, content, or author" />{search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}>×</button>}</label><span className="story-count">{visibleBlogs.length.toString().padStart(2, '0')} STORIES</span></div>
          </div>

          {error && <div className="error-banner" role="alert"><span>Something went wrong</span><p>{error}</p><button className="button button-quiet" type="button" onClick={() => { setLoading(true); loadBlogs() }}>Try again</button></div>}

          {loading ? <div className="blog-grid" aria-label="Loading stories">{[1, 2, 3].map((item) => <div className="skeleton-card" key={item}><div className="skeleton-image" /><div className="skeleton-line short" /><div className="skeleton-line" /><div className="skeleton-line medium" /></div>)}</div>
            : visibleBlogs.length ? <div className="blog-grid">
              {visibleBlogs.map((blog, index) => <article className={`blog-card ${index === 0 && !search ? 'featured-card' : ''}`} key={blog.id}>
                <button className="card-image-button" type="button" onClick={() => openReader(blog)} aria-label={`Read ${blog.title}`}>
                  {blog.imageUrl ? <img className="card-image" src={blog.imageUrl} alt="" loading="lazy" /> : <div className="image-placeholder"><span>c.</span></div>}
                  {index === 0 && !search && <span className="featured-label">EDITOR'S PICK</span>}
                </button>
                <div className="card-body">
                  <div className="card-meta"><span className="category-pill">{blog.category || 'Stories'}</span><span>{new Date(`${blog.date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span></div>
                  <button className="card-title-button" type="button" onClick={() => openReader(blog)}><h3>{blog.title}</h3></button>
                  <p className="card-excerpt">{blog.content}</p>
                  <div className="card-footer"><span>By <strong>{blog.author}</strong></span><button type="button" onClick={() => openReader(blog)}>READ STORY <span>↗</span></button></div>
                </div>
              </article>)}
            </div> : <div className="empty-state"><span className="empty-icon">✳</span><h3>{search ? 'No stories found.' : 'The notebook is still open.'}</h3><p>{search ? 'Try another keyword or clear your search.' : 'Be the first to share something worth staying for.'}</p>{search ? <button className="button button-quiet" type="button" onClick={() => setSearch('')}>Clear search</button> : <button className="button button-primary" type="button" onClick={() => setModal({ type: 'create' })}>Write the first story</button>}</div>}
        </section>
      </main>

      <footer className="footer" id="about"><a className="wordmark" href="#"><span className="wordmark-icon">c.</span> commonplace<span className="wordmark-dot">.</span></a><span>Made for curious minds, everywhere.</span><span>© 2025 COMMONPLACE JOURNAL</span></footer>

      {modal?.type === 'create' && <BlogForm onClose={() => setModal(null)} onSave={saveBlog} saving={saving} />}
      {modal?.type === 'edit' && <BlogForm key={modal.blog.id} initialBlog={modal.blog} onClose={() => setModal(null)} onSave={saveBlog} saving={saving} />}
      {modal?.type === 'reader' && <BlogReader blog={modal.blog} loading={modal.loading} error={error} onClose={() => setModal(null)} onEdit={editBlog} onDelete={deleteBlog} />}
    </div>
  )
}

export default App
