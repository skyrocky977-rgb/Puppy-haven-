import React, { useEffect, useMemo, useState } from "react";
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

function getSocialProfileUrl(configuredUrl, fallback, variableName) {
  if (!configuredUrl) return fallback;
  try {
    const url = new URL(configuredUrl);
    if (url.protocol === "https:") return url.href;
  } catch (error) {
    console.warn(`Ignoring invalid ${variableName}; using the default social link.`, error);
    return fallback;
  }
  console.warn(`Ignoring non-HTTPS ${variableName}; using the default social link.`);
  return fallback;
}

const SOCIAL_PROFILES = [
  { name: "TikTok", url: getSocialProfileUrl(import.meta.env.VITE_TIKTOK_PROFILE_URL, "https://www.tiktok.com/", "VITE_TIKTOK_PROFILE_URL") },
  { name: "Facebook", url: getSocialProfileUrl(import.meta.env.VITE_FACEBOOK_PROFILE_URL, "https://www.facebook.com/", "VITE_FACEBOOK_PROFILE_URL") },
  { name: "Telegram", url: getSocialProfileUrl(import.meta.env.VITE_TELEGRAM_PROFILE_URL, "https://t.me/", "VITE_TELEGRAM_PROFILE_URL") },
  { name: "Instagram", url: getSocialProfileUrl(import.meta.env.VITE_INSTAGRAM_PROFILE_URL, "https://www.instagram.com/", "VITE_INSTAGRAM_PROFILE_URL") },
];

const PUPPIES = [
  {
    id: 1,
    name: "Milo",
    breed: "Golden Retriever",
    age: "10 weeks",
    gender: "Male",
    baseUsd: 850,
    imageUrl: "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=900&q=85",
    photos: [
      "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1633722715463-d30f4f325e24?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1518717758536-85ae29035b6d?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=1200&q=85",
    ],
    videoUrl: "https://videos.pexels.com/video-files/3195394/3195394-hd_1920_1080_25fps.mp4",
    description: "A sunny, people-loving pup who is always ready for a walk or a cuddle.",
    summary: "A gentle, affectionate companion raised with care.",
  },
  {
    id: 2,
    name: "Luna",
    breed: "French Bulldog",
    age: "12 weeks",
    gender: "Female",
    baseUsd: 1100,
    imageUrl: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=900&q=85",
    photos: [
      "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1588943211346-0908a1fb0b01?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=1200&q=85",
    ],
    videoUrl: "",
    description: "A curious little companion with a big personality and a gentle heart.",
    summary: "A playful little soul with a big personality.",
  },
  {
    id: 3,
    name: "Coco",
    breed: "Labrador Mix",
    age: "9 weeks",
    gender: "Female",
    baseUsd: 650,
    imageUrl: "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=900&q=85",
    photos: [
      "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1551717743-49959800b1f6?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1534361960057-19889db9621e?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1505628346881-b72b27e84530?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1518717758536-85ae29035b6d?auto=format&fit=crop&w=1200&q=85",
    ],
    videoUrl: "",
    description: "A playful, affectionate friend who would love to grow up with a family.",
    summary: "A joyful, curious friend ready for family adventures.",
  },
];

const EMPTY_DRAFT = {
  title: "",
  breed: "",
  gender: "Female",
  age: "",
  baseUsd: "",
  summary: "",
  caption: "",
  imageUrl: "",
  photos: [],
  videoUrl: "",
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

function postFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    breed: row.breed,
    gender: row.gender,
    age: row.age,
    baseUsd: Number(row.base_usd),
    summary: row.summary,
    caption: row.caption,
    imageUrl: row.photo_urls?.[0] || "",
    photos: row.photo_urls || [],
    photoPaths: row.photo_paths || [],
    videoUrl: row.video_url || "",
    videoPath: row.video_path || "",
    date: row.date,
    facebookUrl: row.facebook_url || "",
    puppyId: row.id,
  };
}

function puppyFromRow(row) {
  const post = postFromRow(row);
  return {
    id: post.id,
    name: post.title,
    breed: post.breed,
    gender: post.gender,
    age: post.age,
    baseUsd: post.baseUsd,
    summary: post.summary,
    description: post.caption,
    imageUrl: post.imageUrl,
    photos: post.photos,
    photoPaths: post.photoPaths,
    videoUrl: post.videoUrl,
    videoPath: post.videoPath,
  };
}

function getPostMediaUrl(path) {
  return supabase.storage.from("puppy-media").getPublicUrl(path).data.publicUrl;
}

function PostForm({ draft, setDraft, editing, onSubmit, onCancel, photoFiles, setPhotoFiles, videoFile, setVideoFile }) {
  const update = (event) => {
    setDraft((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  return (
    <form className="post-form" onSubmit={onSubmit}>
      <h3>{editing ? "Edit puppy listing" : "Create a puppy listing"}</h3>
      <label>
        Puppy name
        <input name="title" value={draft.title} onChange={update} required maxLength={100} />
      </label>
      <div className="form-row">
        <label>Breed<input name="breed" value={draft.breed} onChange={update} required maxLength={100} /></label>
        <label>Age<input name="age" value={draft.age} onChange={update} required maxLength={40} placeholder="10 weeks" /></label>
      </div>
      <div className="form-row">
        <label>Gender<select name="gender" value={draft.gender} onChange={update}><option>Female</option><option>Male</option></select></label>
        <label>Adoption fee (USD)<input name="baseUsd" type="number" min="0" step="1" value={draft.baseUsd} onChange={update} required /></label>
      </div>
      <label>Summary<input name="summary" value={draft.summary} onChange={update} required maxLength={180} /></label>
      <label>
        Puppy details
        <textarea name="caption" value={draft.caption} onChange={update} required rows={4} maxLength={1000} />
      </label>
      <label>
        Puppy photos (choose at least 5)
        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={(event) => setPhotoFiles(Array.from(event.target.files ?? []))} />
        <small>{(draft.photoPaths?.length || 0) + photoFiles.length} photo(s) stored or selected.</small>
      </label>
      <label>
        Puppy video (required)
        <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)} />
        <small>{videoFile?.name || (draft.videoPath ? "A video is already saved for this puppy." : "Choose one video, up to 100 MB.")}</small>
      </label>
      {draft.photos.length > 0 && <div className="post-gallery-preview">{draft.photos.slice(0, 5).map((url) => <img key={url} src={url} alt="" />)}</div>}
      <label>Published date<input name="date" type="date" value={draft.date} onChange={update} required /></label>
      <label>
        Facebook post URL
        <input name="facebookUrl" type="url" value={draft.facebookUrl} onChange={update} />
      </label>
      <div className="form-actions">
        <button className="button button-primary" type="submit">{editing ? "Save changes" : "Add puppy"}</button>
        {editing && <button className="button button-secondary" type="button" onClick={onCancel}>Cancel edit</button>}
      </div>
    </form>
  );
}

export default function App() {
  const [market, setMarket] = useState(MARKETS[0]);
  const [puppies, setPuppies] = useState(PUPPIES);
  const [selectedPuppy, setSelectedPuppy] = useState(null);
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
  const [inquiryNotice, setInquiryNotice] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [filter, setFilter] = useState("All puppies");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("Featured");
  const [readMore, setReadMore] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [galleryTouchStart, setGalleryTouchStart] = useState(null);
  const [photoFiles, setPhotoFiles] = useState([]);
  const [videoFile, setVideoFile] = useState(null);
  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(window.localStorage.getItem("puppy-haven-favorites") || "[]");
    } catch {
      return [];
    }
  });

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
          console.error("Could not check account restrictions:", error.message);
          setRestriction(null);
          setIsAdmin(false);
          return;
        }
        const account = Array.isArray(data) ? data[0] : data;
        setRestriction(account?.status ? { status: account.status, expiresAt: account.expires_at } : null);
        setIsAdmin(Boolean(account?.is_admin));
      } catch (error) {
        if (active) {
          console.error("Could not check account restrictions:", error.message);
          setRestriction(null);
          setIsAdmin(false);
        }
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
    let active = true;
    const loadSavedPosts = async () => {
      try {
        if (supabase) {
          const { data, error } = await supabase.from("puppy_posts").select("*").order("created_at", { ascending: false });
          if (error) throw error;
          if (data?.length) {
            if (active) {
              setPosts(data.map(postFromRow));
              setPuppies([...PUPPIES, ...data.map(puppyFromRow)]);
            }
            return;
          }
        }
        if (active) setPosts(loadPosts());
      } catch (error) {
        if (active) setStorageError(`Could not load saved posts: ${error.message}`);
      }
    };
    void loadSavedPosts();
    return () => { active = false; };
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
    setPhotoFiles([]);
    setVideoFile(null);
  };

  const editPost = (post) => {
    setEditingPostId(post.id);
    setDraft({
      title: post.title,
      breed: post.breed || "",
      gender: post.gender || "Female",
      age: post.age || "",
      baseUsd: post.baseUsd || "",
      summary: post.summary || "",
      caption: post.caption,
      imageUrl: post.imageUrl,
      photos: post.photos || (post.imageUrl ? [post.imageUrl] : []),
      photoPaths: post.photoPaths || [],
      videoUrl: post.videoUrl || "",
      videoPath: post.videoPath || "",
      date: post.date,
      facebookUrl: post.facebookUrl,
      puppyId: post.puppyId ? String(post.puppyId) : "",
    });
    setPhotoFiles([]);
    setVideoFile(null);
  };

  const submitPost = async (event) => {
    event.preventDefault();
    const existingPhotos = draft.photos || [];
    const totalPhotos = (draft.photoPaths?.length || 0) + photoFiles.length;
    if (totalPhotos < 5 || (!videoFile && !draft.videoPath)) {
      setStorageError("Each post needs at least five photos and one video.");
      return;
    }
    if (photoFiles.some((file) => file.size > 20 * 1024 * 1024) || (videoFile && videoFile.size > 100 * 1024 * 1024)) {
      setStorageError("Photos must be 20 MB or smaller and videos must be 100 MB or smaller.");
      return;
    }
    setStorageError("");
    const id = editingPostId || (globalThis.crypto?.randomUUID?.() ?? `post-${Date.now()}`);
    const uploadedPaths = [];
    try {
      let photoPaths = [...(draft.photoPaths || [])];
      let videoPath = draft.videoPath || "";
      if (supabase) {
        for (const file of photoFiles) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const path = `${authUser.id}/${id}/${crypto.randomUUID()}-${safeName}`;
          const { error } = await supabase.storage.from("puppy-media").upload(path, file, { contentType: file.type, upsert: false });
          if (error) throw error;
          uploadedPaths.push(path);
          photoPaths.push(path);
        }
        if (videoFile) {
          const safeName = videoFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          videoPath = `${authUser.id}/${id}/${crypto.randomUUID()}-${safeName}`;
          const { error } = await supabase.storage.from("puppy-media").upload(videoPath, videoFile, { contentType: videoFile.type, upsert: false });
          if (error) throw error;
          uploadedPaths.push(videoPath);
        }
      }
      const photoUrls = supabase
        ? photoPaths.map(getPostMediaUrl)
        : [...existingPhotos];
      const post = {
        ...draft,
        id,
        baseUsd: Number(draft.baseUsd),
        photos: photoUrls,
        photoPaths,
        videoPath,
        videoUrl: supabase && videoPath ? getPostMediaUrl(videoPath) : draft.videoUrl,
        imageUrl: photoUrls[0] || draft.imageUrl,
        puppyId: supabase ? id : undefined,
      };
      if (supabase) {
        const { error } = await supabase.from("puppy_posts").upsert({
          id: post.id,
          title: post.title,
          breed: post.breed,
          gender: post.gender,
          age: post.age,
          base_usd: post.baseUsd,
          summary: post.summary,
          caption: post.caption,
          date: post.date,
          facebook_url: post.facebookUrl || null,
          puppy_id: null,
          photo_urls: post.photos,
          photo_paths: post.photoPaths,
          video_url: post.videoUrl,
          video_path: post.videoPath,
        });
        if (error) throw error;
      }
      const updatedPosts = editingPostId
        ? posts.map((item) => item.id === editingPostId ? post : item)
        : [post, ...posts];
      if (!supabase && !persistPosts(updatedPosts)) return;
      if (supabase) {
        setPosts(updatedPosts);
        const puppy = {
          id: post.id,
          name: post.title,
          breed: post.breed,
          gender: post.gender,
          age: post.age,
          baseUsd: post.baseUsd,
          summary: post.summary,
          description: post.caption,
          imageUrl: post.imageUrl,
          photos: post.photos,
          photoPaths: post.photoPaths,
          videoUrl: post.videoUrl,
          videoPath: post.videoPath,
        };
        setPuppies((current) => current.some((item) => item.id === puppy.id)
          ? current.map((item) => item.id === puppy.id ? puppy : item)
          : [...current, puppy]);
      }
      setEditingPostId(null);
      setDraft(EMPTY_DRAFT);
      setPhotoFiles([]);
      setVideoFile(null);
    } catch (error) {
      if (supabase && uploadedPaths.length) {
        const { error: cleanupError } = await supabase.storage.from("puppy-media").remove(uploadedPaths);
        if (cleanupError) console.error("Could not remove an unlinked puppy media upload:", cleanupError.message);
      }
      setStorageError(`Could not save post: ${error.message}`);
    }
  };

  const deletePost = async (postId) => {
    if (!window.confirm("Delete this post from this browser?")) return;
    const updatedPosts = posts.filter((post) => post.id !== postId);
    const post = posts.find((item) => item.id === postId);
    try {
      if (supabase) {
        const { error } = await supabase.from("puppy_posts").delete().eq("id", postId);
        if (error) throw error;
        const paths = [...(post?.photoPaths || []), ...(post?.videoPath ? [post.videoPath] : [])];
        if (paths.length) {
          const { error: removalError } = await supabase.storage.from("puppy-media").remove(paths);
          if (removalError) throw removalError;
        }
        setPosts(updatedPosts);
        setPuppies((current) => current.filter((puppy) => puppy.id !== postId));
      } else if (!persistPosts(updatedPosts)) return;
    } catch (error) {
      setStorageError(`Could not delete post: ${error.message}`);
      return;
    }
    if (editingPostId === postId) {
      setEditingPostId(null);
      setDraft(EMPTY_DRAFT);
    }
  };

  const linkedPuppy = (puppyId) => puppies.find((puppy) => puppy.id === puppyId);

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

  const visiblePuppies = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    const filtered = puppies.filter((puppy) => {
      const matchesSearch = !normalizedSearch || `${puppy.name} ${puppy.breed}`.toLowerCase().includes(normalizedSearch);
      const matchesFilter = filter === "All puppies"
        || filter === "Ready to go home"
        || (filter === "Female" && puppy.gender === "Female")
        || (filter === "Male" && puppy.gender === "Male")
        || (filter === "Favorites" && favorites.includes(puppy.id));
      return matchesSearch && matchesFilter;
    });
    return sortBy === "Price: low to high"
      ? [...filtered].sort((first, second) => first.baseUsd - second.baseUsd)
      : sortBy === "Name"
        ? [...filtered].sort((first, second) => first.name.localeCompare(second.name))
        : filtered;
  }, [favorites, filter, puppies, search, sortBy]);

  const toggleFavorite = (puppyId) => {
    setFavorites((current) => {
      const next = current.includes(puppyId) ? current.filter((id) => id !== puppyId) : [...current, puppyId];
      window.localStorage.setItem("puppy-haven-favorites", JSON.stringify(next));
      return next;
    });
  };

  const openPuppy = (puppy) => {
    setGalleryIndex(0);
    setGalleryTouchStart(null);
    setSelectedPuppy(puppy);
  };

  const openChat = (puppy) => {
    window.location.assign(puppy ? `/chat?puppy=${encodeURIComponent(puppy.name)}` : "/chat");
  };

  const changeGallery = (direction) => {
    if (!selectedPuppy) return;
    const itemCount = selectedPuppy.photos.length + (selectedPuppy.videoUrl ? 1 : 0);
    setGalleryIndex((current) => (current + direction + itemCount) % itemCount);
  };

  const sharePuppy = async () => {
    const shareData = { title: `${selectedPuppy.name} | Puppy Haven`, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else {
        await navigator.clipboard.writeText(shareData.url);
        setInquiryNotice("Puppy link copied.");
      }
    } catch (error) {
      if (error.name !== "AbortError") setInquiryNotice(`Could not share this puppy: ${error.message}`);
    }
  };

  const shareWebsite = async () => {
    const shareData = {
      title: "Puppy Haven",
      text: "Meet your forever friend at Puppy Haven.",
      url: window.location.origin,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
      if (!navigator.clipboard?.writeText) throw new Error("Sharing and clipboard access are unavailable in this browser.");
      await navigator.clipboard.writeText(shareData.url);
      setInquiryNotice("Puppy Haven link copied. Share it with a friend.");
    } catch (error) {
      if (error.name !== "AbortError") setInquiryNotice(`Could not share the website link: ${error.message}`);
    }
  };

  return (
    <main className="site-shell" id="top">
      <div className="announcement-bar"><span>Thoughtful puppy delivery, nationwide and worldwide.</span> <a href="#delivery">Learn about delivery</a></div>
      <header className="site-header">
        <button className="icon-button menu-button" type="button" aria-label="Open navigation menu" onClick={() => setDrawerOpen(true)}>☰</button>
        <a className="brand" href="#top" aria-label="Puppy Haven home">
          <span className="brand-mark" aria-hidden="true">🐾</span>
          <span><strong>Puppy Haven</strong><small>Find your forever friend</small></span>
        </a>
        <label className="header-search">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by breed or puppy name" aria-label="Search by breed or puppy name" />
        </label>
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
        <nav className="account-nav" aria-label="Account and chat">
          <button className="icon-button favorite-nav" type="button" aria-label="Show favorites" onClick={() => {
            setFilter("Favorites");
            document.getElementById("puppies")?.scrollIntoView({ behavior: "smooth" });
          }}>♡ <span>{favorites.length}</span></button>
          <a className="header-chat-link" href="/chat" aria-label="Chat with us">
            <svg className="header-chat-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 7.4 7.4 0 0 1-3.6-.9L4 20l1.9-4.2a7.4 7.4 0 0 1-.9-3.6 7.5 7.5 0 1 1 15 0Z" />
            </svg>
            <span className="header-chat-full">Chat with us</span>
            <span className="header-chat-short" aria-hidden="true">Chat</span>
          </a>
          <button className="account-button" type="button" onClick={() => {
            setAccountDialogOpen(true);
          }}>{authUser ? "My account" : "Account"}</button>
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
      <section className="breed-intro">
        <div><p className="eyebrow">A safe place to find your best friend</p><h1>Find your forever puppy</h1>
          <p>{readMore ? "Meet thoughtfully raised puppies, learn about their care, and connect directly with our team. Every puppy is supported through a safe, caring transition into their new home." : "Meet the little companions waiting for a loving home."}</p>
        </div>
        <button className="text-action" type="button" onClick={() => setReadMore((current) => !current)}>{readMore ? "Read less" : "Read more"}</button>
      </section>
      <section className="content-section" id="puppies">
        <div className="listing-heading">
          <div><p className="eyebrow">Ready to meet you</p><h2>Available puppies</h2></div>
          <span className="section-count">{visiblePuppies.length} sweet companions</span>
        </div>
        <div className="filter-strip" aria-label="Puppy filters">
          {["Filter", "Sort", "Female", "Male", "Ready to go home"].map((label) => (
            label === "Sort"
              ? <label className="filter-pill" key={label}>Sort
                <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort puppies">
                  <option>Featured</option><option>Name</option><option>Price: low to high</option>
                </select>
              </label>
              : <button key={label} className={`filter-pill${(label === "Filter" ? filter === "All puppies" : filter === label) ? " active" : ""}`} type="button" onClick={() => setFilter(label === "Filter" ? "All puppies" : label)}>{label}</button>
          ))}
        </div>
        <div className="puppy-grid">
          {visiblePuppies.map((puppy) => (
            <article className="puppy-card" key={puppy.id}>
              <div className="puppy-card-image">
                <button className="puppy-image-open" type="button" aria-label={`View ${puppy.name} details`} onClick={() => openPuppy(puppy)}>
                  <img src={puppy.imageUrl} alt={`${puppy.name}, an adoptable ${puppy.breed}`} loading="lazy" />
                </button>
                <button className={`card-favorite${favorites.includes(puppy.id) ? " is-favorite" : ""}`} type="button" aria-label={`${favorites.includes(puppy.id) ? "Remove" : "Add"} ${puppy.name} ${favorites.includes(puppy.id) ? "from" : "to"} favorites`} onClick={(event) => {
                  event.stopPropagation();
                  toggleFavorite(puppy.id);
                }}>{favorites.includes(puppy.id) ? "♥" : "♡"}</button>
                {puppy.videoUrl && <span className="video-badge" aria-label="Video available">▶ Video</span>}
              </div>
              <div className="puppy-card-content">
                <span className="puppy-breed">{puppy.breed}</span>
                <button className="puppy-name" type="button" onClick={() => openPuppy(puppy)}>{puppy.name}</button>
                <p className="muted">{puppy.gender} · {puppy.age}</p>
                <p className="availability">● Ready to go home</p>
                <span className="price">{formatPrice(puppy.baseUsd)}</span>
              </div>
            </article>
          ))}
          {visiblePuppies.length === 0 && <p className="empty-listings">No puppies match those filters yet.</p>}
        </div>
      </section>

      <section className="content-section updates-section" id="delivery">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Raised with care</p>
            <h2>Meet them a little better</h2>
          </div>
          {isAdmin && <button className="manage-link" type="button" onClick={() => setManagePostsOpen(true)}>Manage puppies</button>}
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
                    {post.facebookUrl && <a className="button button-secondary" href={post.facebookUrl} target="_blank" rel="noreferrer">View on Facebook <span aria-hidden="true">↗</span></a>}
                    {puppy && (
                      <button className="button button-link" type="button" onClick={() => openPuppy(puppy)}>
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

      <section className="social-footer" aria-labelledby="social-footer-title">
        <div className="social-footer-heading">
          <div>
            <p className="eyebrow">Stay connected</p>
            <h2 id="social-footer-title">Follow Puppy Haven</h2>
          </div>
          <button className="button button-secondary social-native-share" type="button" onClick={shareWebsite}>Share website</button>
        </div>
        <nav className="social-profile-links" aria-label="Social media profiles">
          {SOCIAL_PROFILES.map((profile) => (
            <a className="social-link" key={profile.name} href={profile.url} target="_blank" rel="noopener noreferrer">
              <span>{profile.name}</span><span aria-hidden="true">↗</span>
            </a>
          ))}
        </nav>
        <div className="social-share-links" aria-label="Share Puppy Haven">
          <a className="social-link" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.origin)}`} target="_blank" rel="noopener noreferrer">Share on Facebook <span aria-hidden="true">↗</span></a>
          <a className="social-link" href={`https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encodeURIComponent("Puppy Haven")}`} target="_blank" rel="noopener noreferrer">Share on Telegram <span aria-hidden="true">↗</span></a>
        </div>
      </section>

      <footer className="site-footer">
        <span>Made with love at Puppy Haven</span>
        {isAdmin && <button className="footer-manage-link" type="button" onClick={() => setManagePostsOpen(true)}>Manage puppies</button>}
      </footer>

      {selectedPuppy && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelectedPuppy(null);
        }}>
          <section className="dialog puppy-dialog" role="dialog" aria-modal="true" aria-labelledby="puppy-dialog-title">
            <button className="dialog-close" type="button" aria-label="Close puppy details" onClick={() => setSelectedPuppy(null)}>×</button>
            <div className="detail-gallery">
              <div className="detail-main-media" onTouchStart={(event) => setGalleryTouchStart(event.touches[0].clientX)} onTouchEnd={(event) => {
                if (galleryTouchStart === null) return;
                const distance = event.changedTouches[0].clientX - galleryTouchStart;
                if (Math.abs(distance) > 45) changeGallery(distance < 0 ? 1 : -1);
                setGalleryTouchStart(null);
              }}>
                {galleryIndex < selectedPuppy.photos.length
                  ? <img src={selectedPuppy.photos[galleryIndex]} alt={`${selectedPuppy.name} photo ${galleryIndex + 1}`} />
                  : <video src={selectedPuppy.videoUrl} controls playsInline />}
                <button className="gallery-arrow gallery-prev" type="button" aria-label="Previous media" onClick={() => changeGallery(-1)}>‹</button>
                <button className="gallery-arrow gallery-next" type="button" aria-label="Next media" onClick={() => changeGallery(1)}>›</button>
                <button className="view-photos" type="button" onClick={() => setGalleryIndex((galleryIndex + 1) % selectedPuppy.photos.length)}>View {selectedPuppy.photos.length} photos</button>
              </div>
              <div className="detail-thumbnails">
                {selectedPuppy.photos.slice(0, selectedPuppy.videoUrl ? 4 : 5).map((photo, index) => <button className={galleryIndex === index ? "selected" : ""} type="button" key={photo} aria-label={`View photo ${index + 1}`} onClick={() => setGalleryIndex(index)}><img src={photo} alt="" /></button>)}
                {selectedPuppy.videoUrl && <button className={`video-thumb${galleryIndex === selectedPuppy.photos.length ? " selected" : ""}`} type="button" aria-label="Play puppy video" onClick={() => setGalleryIndex(selectedPuppy.photos.length)}><img src={selectedPuppy.imageUrl} alt="" /><span>▶</span></button>}
              </div>
            </div>
            <div className="dialog-content detail-content">
              <p className="eyebrow">{selectedPuppy.breed} · {selectedPuppy.gender} · {selectedPuppy.age}</p>
              <div className="detail-title-row"><h2 id="puppy-dialog-title">{selectedPuppy.name}</h2><span className="available-badge">Available · 18 viewing</span></div>
              <p>{selectedPuppy.summary} {selectedPuppy.description}</p>
              <div className="detail-actions">
                <button className="button button-secondary" type="button" onClick={sharePuppy}>Share</button>
                <button className="button button-secondary" type="button" onClick={() => toggleFavorite(selectedPuppy.id)}>{favorites.includes(selectedPuppy.id) ? "♥ Saved" : "♡ Favorite"}</button>
              </div>
              <div className="breeder-card"><span className="breeder-avatar">PH</span><div><strong>Puppy Haven Family</strong><small>Verified breeder · Raised with care</small></div><span className="verified-mark">✓ Verified</span></div>
              <div className="detail-info"><strong>Registry & care</strong><span>Health checked · Vaccinated · Vet records included</span></div>
              <div className="detail-info"><strong>Delivery & pickup</strong><span>✓ Safe delivery options</span><span>✓ Meet your puppy in person</span><span>✓ Ongoing care support</span></div>
              <div className="detail-price"><div><span>Adoption fee</span><strong>{formatPrice(selectedPuppy.baseUsd)}</strong></div><button type="button" className="text-action" onClick={() => setInquiryNotice("Flexible payment options are available. Message our team for details.")}>Payment options</button></div>
              <button className="button button-secondary button-full" type="button" onClick={() => openChat(selectedPuppy)}>Request info</button>
              <button className="button button-primary button-full" type="button" onClick={() => openChat(selectedPuppy)}>Take me home</button>
            </div>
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
                <p className="eyebrow">Puppy Haven media library</p>
                <h2 id="manager-title">Manage Puppy Posts</h2>
              </div>
              <button className="dialog-close" type="button" aria-label="Close post manager" onClick={closeManager}>×</button>
            </div>
            <p className="manager-note">Create a puppy listing with at least five photos and one video. The first photo becomes its listing cover.</p>
            {storageError && <p className="storage-error" role="alert">{storageError}</p>}
            <div className="manager-layout">
              <PostForm
                draft={draft}
                setDraft={setDraft}
                editing={Boolean(editingPostId)}
                onSubmit={submitPost}
                photoFiles={photoFiles}
                setPhotoFiles={setPhotoFiles}
                videoFile={videoFile}
                setVideoFile={setVideoFile}
                onCancel={() => {
                  setEditingPostId(null);
                  setDraft(EMPTY_DRAFT);
                  setPhotoFiles([]);
                  setVideoFile(null);
                }}
              />
              <div className="managed-posts">
                <h3>Published puppy posts <span>{posts.length}</span></h3>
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
      {drawerOpen && (
        <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDrawerOpen(false);
        }}>
          <nav className="navigation-drawer" aria-label="Main menu">
            <div className="drawer-heading"><strong>Explore Puppy Haven</strong><button className="dialog-close" type="button" aria-label="Close menu" onClick={() => setDrawerOpen(false)}>×</button></div>
            <label className="header-search drawer-search"><span className="search-icon" aria-hidden="true">⌕</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by breed or puppy name" aria-label="Search by breed or puppy name" /></label>
            {["Browse all puppies", "Breed", "Lifestyle", "How it works", "About us", "Delivery & care", "Favorites", "Help & support", "Contact us", "Chat"].map((item) => (
              <a key={item} href={item === "Chat" ? "/chat" : item === "Favorites" ? "#puppies" : "#delivery"} onClick={() => {
                if (item === "Favorites") setFilter("Favorites");
                setDrawerOpen(false);
              }}>{item}<span aria-hidden="true">›</span></a>
            ))}
          </nav>
        </div>
      )}
      {accountDialogOpen && (authUser ? (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setAccountDialogOpen(false);
        }}>
          <section className="dialog account-dialog account-menu-dialog" role="dialog" aria-modal="true" aria-labelledby="account-menu-title">
            <button className="dialog-close account-close" type="button" aria-label="Close account dialog" onClick={() => setAccountDialogOpen(false)}>×</button>
            <p className="eyebrow">Your Puppy Haven</p><h2 id="account-menu-title">My account</h2>
            <p className="account-description">{authUser.email}</p>
            <a className="account-menu-link" href="#puppies" onClick={() => setAccountDialogOpen(false)}>Profile <span>›</span></a>
            <a className="account-menu-link" href="#puppies" onClick={() => {
              setFilter("Favorites");
              setAccountDialogOpen(false);
            }}>Favorites <span>›</span></a>
            <a className="account-menu-link" href="/chat">Chat <span>›</span></a>
            {isAdmin && <button className="account-menu-link" type="button" onClick={() => {
              setAccountDialogOpen(false);
              setAdminDashboardOpen(true);
            }}>Admin dashboard <span>›</span></button>}
            <button className="button button-secondary button-full account-signout" type="button" onClick={signOut}>Sign out</button>
          </section>
        </div>
      ) : (
        <AccountDialog
          supabase={supabase}
          configurationError={supabaseConfigurationError}
          onClose={() => setAccountDialogOpen(false)}
          onSignedIn={setAuthUser}
        />
      ))}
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
