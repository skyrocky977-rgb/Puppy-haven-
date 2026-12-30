import React, { useEffect, useState } from "react";
import { POSTS, loadPosts, savePosts } from "./data/posts.js";
import AccountDialog from "./components/AccountDialog.jsx";
import ClientRestrictions from "./components/ClientRestrictions.jsx";
import { supabase, supabaseConfigurationError } from "./lib/supabase.js";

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
  const [authUser, setAuthUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const [adminDashboardOpen, setAdminDashboardOpen] = useState(false);
  const [restriction, setRestriction] = useState(null);
  const [inquiryBody, setInquiryBody] = useState("");
  const [inquiryFile, setInquiryFile] = useState(null);
  const [inquiryError, setInquiryError] = useState("");
  const [inquiryBusy, setInquiryBusy] = useState(false);
  const [inquiryNotice, setInquiryNotice] = useState("");

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;
    let authStateChanged = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      authStateChanged = true;
      setAuthUser(session?.user ?? null);
      setStorageError((current) => current.startsWith("Could not check account session:") ? "" : current);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active || authStateChanged) return;
      if (error) {
        setStorageError(`Could not check account session: ${error.message}`);
        return;
      }
      setAuthUser(data.session?.user ?? null);
      setStorageError((current) => current.startsWith("Could not check account session:") ? "" : current);
    }).catch((error) => {
      if (active && !authStateChanged) {
        setStorageError(`Could not check account session: ${error.message}`);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!supabase || !authUser) {
      setRestriction(null);
      setIsAdmin(false);
      return undefined;
    }
    let active = true;
    const refreshAccountStatus = async () => {
      try {
        const { data, error } = await supabase.rpc("get_my_account_status");
        if (!active) return;
        if (error) {
          setStorageError(`Could not check account restrictions: ${error.message}`);
          return;
        }
        const account = Array.isArray(data) ? data[0] : data;
        setRestriction(account?.status ? { status: account.status, expiresAt: account.expires_at } : null);
        setIsAdmin(Boolean(account?.is_admin));
      } catch (error) {
        if (active) setStorageError(`Could not check account restrictions: ${error.message}`);
      }
    };
    refreshAccountStatus();
    const intervalId = window.setInterval(refreshAccountStatus, 30_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [authUser]);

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

  const submitInquiry = async (event) => {
    event.preventDefault();
    if (!supabase || !authUser || restriction) return;
    setInquiryBusy(true);
    setInquiryError("");
    let attachmentPath;
    try {
      if (inquiryFile) {
        const safeName = inquiryFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        attachmentPath = `${authUser.id}/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from("client-media")
          .upload(attachmentPath, inquiryFile, { contentType: inquiryFile.type, upsert: false });
        if (uploadError) throw uploadError;
      }
      const { error } = await supabase.from("client_messages").insert({
        sender_id: authUser.id,
        body: inquiryBody.trim(),
        attachment_path: attachmentPath ?? null,
      });
      if (error) {
        if (attachmentPath) await supabase.storage.from("client-media").remove([attachmentPath]);
        throw error;
      }
      setInquiryBody("");
      setInquiryFile(null);
      setInquiryPuppy(null);
      setInquiryError("");
      setInquiryNotice("Your message has been sent. We'll be in touch soon.");
    } catch (error) {
      setInquiryError(error.message);
    } finally {
      setInquiryBusy(false);
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setStorageError(`Could not sign out: ${error.message}`);
    else {
      setAuthUser(null);
      setIsAdmin(false);
      setAdminDashboardOpen(false);
      setAccountDialogOpen(false);
    }
  };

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
        <nav className="account-nav" aria-label="Account">
          {isAdmin && <button className="manage-link" type="button" onClick={() => setAdminDashboardOpen(true)}>Admin dashboard</button>}
          {authUser
            ? <button className="manage-link" type="button" onClick={signOut}>Sign out</button>
            : <button className="button button-secondary" type="button" onClick={() => setAccountDialogOpen(true)}>Sign in</button>}
        </nav>
      </header>

      {restriction && (
        <section className="restriction-notice" role="alert">
          <span className="restriction-icon" aria-hidden="true">!</span>
          <div>
            <h1>Account access restricted</h1>
            <p>This Puppy Haven account is {restriction.status === "suspended" ? "temporarily suspended" : "restricted"}. You can’t sign in, send messages, or upload media while this restriction is active.</p>
            {restriction.expiresAt && <p>Access is scheduled to resume {new Date(restriction.expiresAt).toLocaleString()}.</p>}
            <p>If you believe this is a mistake, please contact the site administrator.</p>
          </div>
          <button className="button button-secondary" type="button" onClick={signOut}>Sign out</button>
        </section>
      )}
      {!restriction && <>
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
          {isAdmin && <button className="manage-link" type="button" onClick={() => setManagePostsOpen(true)}>Manage Posts</button>}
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
        {isAdmin && <button className="footer-manage-link" type="button" onClick={() => setManagePostsOpen(true)}>Manage Posts</button>}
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
                setInquiryError("");
                if (!authUser) setAccountDialogOpen(true);
              }}>Ask about adoption</button>
            </div>
          </section>
        </div>
      )}

      {inquiryPuppy && authUser && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setInquiryPuppy(null);
        }}>
          <section className="dialog inquiry-dialog" role="dialog" aria-modal="true" aria-labelledby="inquiry-title">
            <button className="dialog-close account-close" type="button" aria-label="Close adoption inquiry" onClick={() => setInquiryPuppy(null)}>×</button>
            <p className="eyebrow">Let’s find a forever home</p>
            <h2 id="inquiry-title">Ask about {inquiryPuppy.name}</h2>
            <p className="account-description">Send a private message to Puppy Haven. You may attach one photo or video (up to 20 MB).</p>
            <form className="account-form" onSubmit={submitInquiry}>
              <label>Your message
                <textarea rows={5} maxLength={5000} value={inquiryBody} onChange={(event) => setInquiryBody(event.target.value)} required placeholder={`Hello, I’d love to learn more about ${inquiryPuppy.name}.`} />
              </label>
              <label>Photo or video (optional)
                <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  if (file && file.size > 20 * 1024 * 1024) {
                    setInquiryFile(null);
                    setInquiryError("Files must be 20 MB or smaller.");
                  } else {
                    setInquiryFile(file);
                    setInquiryError("");
                  }
                }} />
              </label>
              {inquiryError && <p className="account-message" role="alert">{inquiryError}</p>}
              <div className="form-actions">
                <button className="button button-primary" type="submit" disabled={inquiryBusy || !supabase || Boolean(inquiryError)}>{inquiryBusy ? "Sending…" : "Send message"}</button>
                <button className="button button-secondary" type="button" onClick={() => setInquiryPuppy(null)}>Cancel</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {inquiryNotice && (
        <div className="inquiry-notice" role="status">
          <span>{inquiryNotice}</span>
          <button type="button" aria-label="Dismiss message confirmation" onClick={() => setInquiryNotice("")}>×</button>
        </div>
      )}

      {managePostsOpen && isAdmin && (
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
      </>}
      {accountDialogOpen && (
        <AccountDialog
          supabase={supabase}
          configurationError={supabaseConfigurationError}
          onClose={() => setAccountDialogOpen(false)}
          onSignedIn={setAuthUser}
        />
      )}
      {adminDashboardOpen && isAdmin && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAdminDashboardOpen(false);
        }}>
          <section className="dialog admin-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-title">
            <div className="manager-header">
              <div><p className="eyebrow">Puppy Haven administration</p><h2 id="admin-title">Admin dashboard</h2></div>
              <button className="dialog-close" type="button" aria-label="Close admin dashboard" onClick={() => setAdminDashboardOpen(false)}>×</button>
            </div>
            <ClientRestrictions supabase={supabase} />
          </section>
        </div>
      )}
    </main>
  );
}
