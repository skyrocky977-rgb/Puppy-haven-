export const POSTS = [
  {
    id: "milo-meet-and-greet",
    title: "Milo is ready to meet you",
    caption: "This happy Golden Retriever pup has been practicing his best greetings. Milo loves gentle play, sunny naps, and making new friends. Could your home be his forever home?",
    imageUrl: "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=1000&q=85",
    date: "2026-12-18",
    facebookUrl: "https://www.facebook.com/PuppyHaven/posts/10000000000000001",
    puppyId: 1,
  },
  {
    id: "luna-foster-day",
    title: "A little update from Luna",
    caption: "Luna had a lovely day with our foster team, discovering new toys and showing off her sweet, curious nature. She is looking for a patient family to share all her next adventures.",
    imageUrl: "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=1000&q=85",
    date: "2026-12-11",
    facebookUrl: "https://www.facebook.com/PuppyHaven/posts/10000000000000002",
    puppyId: 2,
  },
  {
    id: "coco-weekly-roundup",
    title: "Coco's favorite thing: playtime",
    caption: "Our little Labrador mix has a knack for turning every day into a game. Coco is growing more confident each week and would love a family ready for puppy cuddles and play.",
    imageUrl: "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1000&q=85",
    date: "2026-12-04",
    facebookUrl: "https://www.facebook.com/PuppyHaven/posts/10000000000000003",
    puppyId: 3,
  },
];

const STORAGE_KEY = "puppy-haven-posts";
const REQUIRED_FIELDS = ["id", "title", "caption", "imageUrl", "date", "facebookUrl"];

function isPost(post) {
  return post !== null
    && typeof post === "object"
    && REQUIRED_FIELDS.every((field) => typeof post[field] === "string")
    && (post.puppyId === undefined || Number.isInteger(post.puppyId));
}

export function loadPosts() {
  const storedPosts = window.localStorage.getItem(STORAGE_KEY);
  if (storedPosts === null) return POSTS;

  const parsedPosts = JSON.parse(storedPosts);
  if (!Array.isArray(parsedPosts) || !parsedPosts.every(isPost)) {
    throw new Error("Saved post data is invalid. Edit or remove the stored data to continue.");
  }
  return parsedPosts;
}

export function savePosts(posts) {
  if (!Array.isArray(posts) || !posts.every(isPost)) {
    throw new Error("Posts must contain a valid title, caption, photo, date, Facebook URL, and optional puppy link.");
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
}
