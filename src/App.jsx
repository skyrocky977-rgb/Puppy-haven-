import React, { useEffect, useState } from "react";
import { POSTS, loadPosts, savePosts } from "./data/posts.js";

const MARKETS = [
  { code: "USD", symbol: "$", rate: 1, label: "United States" },
  { code: "CAD", symbol: "CA$", rate: 1.38, label: "Canada" },
  { code: "AUD", symbol: "A$", rate: 1.53, label: "Australia" },
  { code: "NZD", symbol: "NZ$", rate: 1.68, label: "New Zealand" },
  { code: "SGD", symbol: "S$", rate: 1.34, label: "Singapore" },
  { code: "LRD", symbol: "L$", rate: 192, label: "Liberia" },
  { code: "BSD", symbol: "B$", rate: 1, label: "Bahamas" },
  { code: "JMD", symbol: "J$", rate: 156, label: "Jamaica" },
];

const PUPPIES = [
  {
    id: 1,
    name: "Milo",
    breed: "Golden Retriever",
    age: "10 weeks",
    baseUsd: 850,
    imageUrl: "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=900&q=85",
    description: "A sunny, people-loving pup who is always ready for a walk or a cuddle.",
  },
  {
    id: 2,
    name: "Luna",
    breed: "French Bulldog",
    age: "12 weeks",
    baseUsd: 1100,
    imageUrl: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=900&q=85",
    description: "A curious little companion with a big personality and a gentle heart.",
  },
  {
    id: 3,
    name: "Coco",
    breed: "Labrador Mix",
    age: "9 weeks",
    baseUsd: 650,
    imageUrl: "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=900&q=85",
    description: "A playful, affectionate friend who would love to grow up with a family.",
  },
];

const EMPTY_DRAFT = {
  title: "",
  caption: "",
  imageUrl: "",
  date: new Date().toISOString().slice(0, 10),
  facebookUrl: "",
  puppyId: "",
};

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function PostForm({ draft, setDraft, editing, onSubmit, onCancel }) {
  const update = (event) => {
    setDraft((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  return (
    <form className="post-form" onSubmit={onSubmit}>
      <h3>{editing ? "Edit update" : "Create an update"}</h3>
      <label>
        Post title
        <input name="title" value={draft.title} onChange={update} required maxLength={100} />
      </label>
      <label>
        Caption
        <textarea name="caption" value={draft.caption} onChange={update} required rows={4} maxLength={1000} />
      </label>
      <label>
        Photo URL
        <input name="imageUrl" type="url" value={draft.imageUrl} onChange={update} required />
      </label>
      <div className="form-row">
        <label>
          Date
          <input name="date" type="date" value={draft.date} onChange={update} required />
        </label>
        <label>
          Link a puppy
          <select name="puppyId" value={draft.puppyId} onChange={update}>
            <option value="">No puppy linked</option>
            {PUPPIES.map((puppy) => (
              <option key={puppy.id} value={puppy.id}>{puppy.name}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Facebook post URL
        <input name="facebookUrl" type="url" value={draft.facebookUrl} onChange={update} required />
      </label>
      <div className="form-actions">
        <button className="button button-primary" type="submit">{editing ? "Save changes" : "Add post"}</button>
        {editing && <button className="button button-secondary" type="button" onClick={onCancel}>Cancel edit</button>}
      </div>
    </form>
  );
}

export default function App() {
  const [market, setMarket] = useState(MARKETS[0]);
  const [selectedPuppy, setSelectedPuppy] = useState(null);
  const [inquiryPuppy, setInquiryPuppy] = useState(null);
  const [posts, setPosts] = useState(POSTS);
  const [managePostsOpen, setManagePostsOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState(null);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    try {
      setPosts(loadPosts());
    } catch (error) {
      setStorageError(`Could not load saved posts: ${error.message}`);
    }
  }, []);

  const formatPrice = (usd) => {
    const safeMarket = MARKETS.find((item) => item.code === market?.code) || MARKETS[0];
    const converted = usd * safeMarket.rate;
    return `${safeMarket.symbol}${converted.toLocaleString("en-US", {
      minimumFractionDigits: safeMarket.code === "USD" ? 0 : safeMarket.code === "LRD" || safeMarket.code === "JMD" ? 0 : 2,
      maximumFractionDigits: safeMarket.code === "LRD" || safeMarket.code === "JMD" || safeMarket.code === "USD" ? 0 : 2,
    })} ${safeMarket.code}`;
  };

  const persistPosts = (updatedPosts) => {
    try {
      savePosts(updatedPosts);
      setPosts(updatedPosts);
      setStorageError("");
      return true;
    } catch (error) {
      setStorageError(`Could not save posts in this browser: ${error.message}`);
      return false;
    }
  };

  const closeManager = () => {
    setManagePostsOpen(false);
    setEditingPostId(null);
    setDraft(EMPTY_DRAFT);
  };

  const editPost = (post) => {
    setEditingPostId(post.id);
    setDraft({
      title: post.title,
      caption: post.caption,
      imageUrl: post.imageUrl,
      date: post.date,
      facebookUrl: post.facebookUrl,
      puppyId: post.puppyId ? String(post.puppyId) : "",
    });
  };

  const submitPost = (event) => {
    event.preventDefault();
    const post = {
      ...draft,
      id: editingPostId || (globalThis.crypto?.randomUUID?.() ?? `post-${Date.now()}`),
      puppyId: draft.puppyId ? Number(draft.puppyId) : undefined,
    };
    const updatedPosts = editingPostId
      ? posts.map((item) => item.id === editingPostId ? post : item)
      : [post, ...posts];

    if (persistPosts(updatedPosts)) {
      setEditingPostId(null);
      setDraft(EMPTY_DRAFT);
    }
  };

  const deletePost = (postId) => {
    if (!window.confirm("Delete this post from this browser?")) return;
    const updatedPosts = posts.filter((post) => post.id !== postId);
    if (persistPosts(updatedPosts) && editingPostId === postId) {
      setEditingPostId(null);
      setDraft(EMPTY_DRAFT);
    }
  };

  const linkedPuppy = (puppyId) => PUPPIES.find((puppy) => puppy.id === puppyId);

  return (
    <main className="site-shell">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Puppy Haven home">
          <span className="brand-mark" aria-hidden="true">🐾</span>
          <span><strong>Puppy Haven</strong><small>Find your forever friend</small></span>
        </a>
        <label className="currency-picker">
          <span>Currency</span>
          <select
            value={market.code}
            onChange={(event) => setMarket(MARKETS.find((item) => item.code === event.target.value) || MARKETS[0])}
          >
            {MARKETS.map((item) => (
              <option key={item.code} value={item.code}>{item.code} — {item.label}</option>
            ))}
          </select>
        </label>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">A little love goes a long way</p>
          <h1>Meet your new<br />best friend.</h1>
          <p>Every puppy deserves a safe, loving home. Meet the little ones waiting for theirs.</p>
          <a className="button button-primary" href="#puppies">Meet the puppies</a>
        </div>
        <div className="hero-image" role="img" aria-label="Happy puppy looking for a home" />
      </section>

      <section className="content-section" id="puppies">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Ready to meet you</p>
            <h2>Puppies looking for a home</h2>
          </div>
          <span className="section-count">{PUPPIES.length} sweet companions</span>
        </div>
        <div className="puppy-grid">
          {PUPPIES.map((puppy) => (
            <article className="puppy-card" key={puppy.id}>
              <img src={puppy.imageUrl} alt={`${puppy.name}, an adoptable ${puppy.breed}`} loading="lazy" />
              <div className="puppy-card-content">
                <div className="card-title-row">
                  <h3>{puppy.name}</h3>
                  <span className="age-pill">{puppy.age}</span>
                </div>
                <p className="muted">{puppy.breed}</p>
                <p className="price">{formatPrice(puppy.baseUsd)}</p>
                <button className="button button-primary button-full" type="button" onClick={() => setSelectedPuppy(puppy)}>
                  Meet {puppy.name}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="content-section updates-section" id="updates">
        <div className="section-heading">
          <div>
            <p className="eyebrow">From our little corner</p>
            <h2>Latest Updates</h2>
          </div>
          <button className="manage-link" type="button" onClick={() => setManagePostsOpen(true)}>Manage Posts</button>
        </div>
        {storageError && <p className="storage-error" role="alert">{storageError}</p>}
        <div className="updates-grid">
          {posts.map((post) => {
            const puppy = linkedPuppy(post.puppyId);
            return (
              <article className="update-card" key={post.id}>
                <img className="update-photo" src={post.imageUrl} alt={post.title} loading="lazy" />
                <div className="update-content">
                  <time className="post-date" dateTime={post.date}>{formatDate(post.date)}</time>
                  <h3>{post.title}</h3>
                  <p>{post.caption}</p>
                  <div className="update-actions">
                    <a className="button button-secondary" href={post.facebookUrl} target="_blank" rel="noreferrer">
                      View on Facebook <span aria-hidden="true">↗</span>
                    </a>
                    {puppy && (
                      <button className="button button-link" type="button" onClick={() => setSelectedPuppy(puppy)}>
                        Meet {puppy.name}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <footer className="site-footer">
        <span>Made with love at Puppy Haven</span>
        <button className="footer-manage-link" type="button" onClick={() => setManagePostsOpen(true)}>Manage Posts</button>
      </footer>

      {selectedPuppy && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedPuppy(null);
        }}>
          <section className="dialog puppy-dialog" role="dialog" aria-modal="true" aria-labelledby="puppy-dialog-title">
            <button className="dialog-close" type="button" aria-label="Close puppy details" onClick={() => setSelectedPuppy(null)}>×</button>
            <img src={selectedPuppy.imageUrl} alt={`${selectedPuppy.name} the puppy`} />
            <div className="dialog-content">
              <p className="eyebrow">{selectedPuppy.breed} · {selectedPuppy.age}</p>
              <h2 id="puppy-dialog-title">Meet {selectedPuppy.name}</h2>
              <p>{selectedPuppy.description}</p>
              <p className="price">{formatPrice(selectedPuppy.baseUsd)}</p>
              <button className="button button-primary" type="button" onClick={() => {
                setInquiryPuppy(selectedPuppy);
                setSelectedPuppy(null);
              }}>Start Adoption</button>
            </div>
          </section>
        </div>
      )}

      {inquiryPuppy && (
        <div className="inquiry-notice" role="status">
          <span><strong>Inquiry started:</strong> {inquiryPuppy.name} ({formatPrice(inquiryPuppy.baseUsd)})</span>
          <button type="button" aria-label="Dismiss inquiry notice" onClick={() => setInquiryPuppy(null)}>×</button>
        </div>
      )}

      {managePostsOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeManager();
        }}>
          <section className="dialog manager-dialog" role="dialog" aria-modal="true" aria-labelledby="manager-title">
            <div className="manager-header">
              <div>
                <p className="eyebrow">Updates from your browser</p>
                <h2 id="manager-title">Manage Posts</h2>
              </div>
              <button className="dialog-close" type="button" aria-label="Close post manager" onClick={closeManager}>×</button>
            </div>
            <p className="manager-note">Posts are saved in this browser only. You can connect a shared backend later.</p>
            {storageError && <p className="storage-error" role="alert">{storageError}</p>}
            <div className="manager-layout">
              <PostForm
                draft={draft}
                setDraft={setDraft}
                editing={Boolean(editingPostId)}
                onSubmit={submitPost}
                onCancel={() => {
                  setEditingPostId(null);
                  setDraft(EMPTY_DRAFT);
                }}
              />
              <div className="managed-posts">
                <h3>Published updates <span>{posts.length}</span></h3>
                {posts.map((post) => (
                  <article className="managed-post" key={post.id}>
                    <img src={post.imageUrl} alt="" />
                    <div className="managed-post-info">
                      <strong>{post.title}</strong>
                      <time dateTime={post.date}>{formatDate(post.date)}</time>
                    </div>
                    <div className="managed-post-actions">
                      <button className="text-action" type="button" onClick={() => editPost(post)}>Edit</button>
                      <button className="text-action text-danger" type="button" onClick={() => deletePost(post.id)}>Delete</button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
