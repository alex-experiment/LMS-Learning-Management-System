export function formatWhatsAppNumber(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "94740172552";
  if (digits.startsWith("0") && digits.length === 10) {
    return "94" + digits.slice(1);
  }
  return digits;
}

export const DEFAULT_COURSES = [
  {
    id: "default-1",
    title: "MS Office Package (Word, Excel, PowerPoint)",
    instructor: "Chamindu Madushan",
    duration: "6 weeks",
    level: "Beginner",
    students: 60,
    rating: 4.9,
    ratingCount: 35,
    category: "Productivity",
    badge: "Popular",
    contactNumber: "0740172552",
    image:
      "https://teknertia.com/wp-content/uploads/2023/05/What-is-Microsoft-365-scaled.jpg",
  },
  {
    id: "default-2",
    title: "Graphic Design Course (Photoshop, Illustrator, Figma, XD)",
    instructor: "Chamindu Madushan",
    duration: "8 weeks",
    level: "Beginner → Intermediate",
    students: 95,
    rating: 4.8,
    ratingCount: 28,
    category: "Design",
    badge: "Hands-On",
    contactNumber: "0740172552",
    image:
      "https://blog-frontend.envato.com/cdn-cgi/image/width=4800,quality=75,format=auto/uploads/sites/2/2022/05/graphic-design-tools.png",
  },
  {
    id: "default-3",
    title: "Video Editing (Premiere Pro, Filmora / CapCut)",
    instructor: "Chamika Dilshan",
    duration: "6 weeks",
    level: "Beginner",
    students: 80,
    rating: 4.7,
    ratingCount: 21,
    category: "Media",
    badge: "Practical",
    contactNumber: "0740172552",
    image:
      "https://static.vecteezy.com/system/resources/thumbnails/003/503/501/small_2x/video-editing-timeline-photo.jpg",
  },
  {
    id: "default-4",
    title: "Web Design & Development (Coding / No-Coding)",
    instructor: "Chamindu Madushan",
    duration: "10 weeks",
    level: "Beginner → Intermediate",
    students: 105,
    rating: 4.8,
    ratingCount: 30,
    category: "Web",
    badge: "Career-Ready",
    contactNumber: "0740172552",
    image:
      "https://img.freepik.com/free-photo/computer-program-coding-screen_53876-138060.jpg",
  },
  {
    id: "default-5",
    title: "Digital Content Creation (YouTube & Social Media)",
    instructor: "Chamika Dilshan",
    duration: "5 weeks",
    level: "Beginner",
    students: 70,
    rating: 4.6,
    ratingCount: 18,
    category: "Content",
    badge: "Trending",
    contactNumber: "0740172552",
    image:
      "https://png.pngtree.com/thumb_back/fh260/background/2023/07/16/pngtree-illustration-of-social-media-and-digital-marketing-hands-holding-tablet-with-image_3879893.jpg",
  },
];
