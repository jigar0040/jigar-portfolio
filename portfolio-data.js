/**
 * JIGAR J. BHADRESHWARA — Portfolio Data Configuration
 * ----------------------------------------------------
 * Updated with Jigar's real Instagram page, reel links, tools, services,
 * and 4 Chatoress video projects.
 *
 * TIP (Easy way to update more links later):
 *   Website kholo -> upar "Manage" button par click karo
 *   -> tamari navi Instagram / YouTube links add karo
 *   -> "Save & Share" tab ma "Download portfolio-data.js" click karo
 *   -> aa file ne overwrite kari do ane site upload kari do!
 */

window.PORTFOLIO_DATA = {
  profile: {
    brandMark: "JIGAR",
    fullName: "Jigar J. Bhadreshwara",
    firstName: "JIGAR",
    lastName: "BHADRESHWARA",
    roleLine: "Videographer · Video Editor",
    badge: "Available for Freelance & Collaborations",
    city: "Ahmedabad, Gujarat",
    tagline:
      "Turning raw moments into cinematic stories — from high-energy Instagram reels and food films to timeless event and brand edits.",
    bio: "I'm Jigar J. Bhadreshwara, a passionate videographer and video editor based in Ahmedabad, Gujarat. With a BCA degree from Silver Oak University (2025), I blend sharp technical understanding with a filmmaker's eye for pacing, rhythm, and mood — crafting visuals that stop the scroll and stay with the audience.",
    education: "BCA Graduate · Silver Oak University (2022–2025)",
    phoneDisplay: "+91 75679 78485",
    whatsappNumber: "917567978485", // Country code + number, no + or spaces
    email: "jigarjb2004@gmail.com",
    showreelUrl: "", // Optional: Put your main Showreel YouTube / Instagram Reel link here
    socials: {
      instagram: "https://www.instagram.com/jigs._.2004/",
      youtube: "", // Optional
      behance: "" // Optional
    },
    stats: [
      { value: "4K", label: "Delivery Quality" },
      { value: "9:16 & 16:9", label: "Reels & Cinema" },
      { value: "24–48h", label: "Reel Turnaround" },
      { value: "AMD", label: "Based in Gujarat" }
    ],
    tools: [
      "DaVinci Resolve",
      "CapCut",
      "Figma",
      "Beat-Sync Editing"
    ]
  },

  services: [
    {
      num: "01",
      title: "Videography & Shoots",
      desc: "Clean handheld and gimbal cinematography for events, cafes, food brands, fashion shoots, and creator reels in and around Ahmedabad.",
      tags: ["Reels", "Events", "Brand Shoots"]
    },
    {
      num: "02",
      title: "Video Editing & Pacing",
      desc: "Story-driven cuts, tight rhythm, seamless transitions, and beat-synced edits tailored for Instagram Reels, YouTube, and promos.",
      tags: ["Short-Form", "YouTube", "Promos"]
    }
  ],

  /**
   * Projects / Video Links
   */
  projects: [
    {
      id: "proj-4c-pasta",
      title: "4 Chatoress — Pasta Reel",
      category: "Commercial",
      aspect: "9:16",
      url: "https://drive.google.com/file/d/1oFRc0G-TkLomvzWdE1SUgTAu3b_ehfUv/view?usp=sharing",
      thumbnail: "assets/thumb-pasta-reel.jpg",
      duration: "Main Edit",
      year: "2026",
      role: "Shoot · Video Editing",
      client: "4 Chatoress",
      description:
        "High-energy restaurant food promo reel shot and edited for 4 Chatoress featuring crisp close-up shots, smooth pacing, and appetizing visual storytelling.",
      featured: true,
      isSample: false
    },
    {
      id: "proj-4c-khavsa",
      title: "4 Chatoress — Khavsa Reel",
      category: "Commercial",
      aspect: "9:16",
      url: "https://drive.google.com/file/d/1AcAmyVeX6qPzY8XuIAKlspCI54Vo10Iw/view?usp=drive_link",
      thumbnail: "assets/thumb-khavsa-reel.jpg",
      duration: "Main Edit",
      year: "2026",
      role: "Shoot · Video Editing",
      client: "4 Chatoress",
      description:
        "Dynamic food reel crafted for 4 Chatoress highlighting signature Khavsa preparation, steam shots, and rhythmic beat-synced cuts built for social media.",
      featured: true,
      isSample: false
    },
    {
      id: "proj-ig-1",
      title: "Dhruvam Trivedi — Live at Anand",
      category: "Events",
      aspect: "9:16",
      url: "https://www.instagram.com/reel/DZdHHWWhVgg/",
      thumbnail: "assets/thumb-live-concert.jpg",
      duration: "Reel",
      year: "2026",
      role: "Shoot by @jigs._.2004 · Edit by @spframes.in",
      client: "SP Frames",
      description:
        "Live event shoot capturing the soulful vibes of Dhruvam Trivedi performing live at Anand.",
      featured: true,
      isSample: false
    },
    {
      id: "proj-ig-2",
      title: "Student Life in Ahmedabad",
      category: "Reels",
      aspect: "9:16",
      url: "https://www.instagram.com/reel/DU3RSjACCCk/",
      thumbnail: "assets/thumb-student-life.jpg",
      duration: "Reel",
      year: "2026",
      role: "Shoot · Video Editing",
      client: "@jigs._.2004",
      views: "", // Enter your real reel view count (e.g. "5.2K")
      likes: "77",
      comments: "2",
      description:
        "Candid reel edit capturing everyday student life vibes across Ahmedabad, Gujarat.",
      featured: false,
      isSample: false
    },
    {
      id: "proj-ig-3",
      title: "Finally Audio mil gya!",
      category: "Reels",
      aspect: "9:16",
      url: "https://www.instagram.com/reel/DfhSXmDM-P_/",
      thumbnail: "assets/thumb-night-reel.jpg",
      duration: "Reel",
      year: "2026",
      role: "Creator · Video Editing",
      client: "@jigs._.2004",
      views: "", // Enter your real reel view count (e.g. "25K")
      likes: "1,161",
      comments: "2",
      description:
        "Relatable viral Instagram reel on @jigs._.2004 — \"Finally Audio mil gya!\"",
      featured: true,
      isSample: false
    }
  ]
};
