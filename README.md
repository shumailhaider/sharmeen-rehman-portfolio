# Sharmeen Rehman: Artist Portfolio

A portfolio website for Sharmeen Rehman, an interdisciplinary artist who connects strategy and design for social and environmental impact. I built it to feel like a piece of art itself: the page opens with thousands of animated dots that drift, then gather to "write" her name.

**Live site:** https://sharmeenrahman.github.io/Portfolio/

![Portfolio screenshot](screenshot.png)

## Features

- **Animated hero.** An HTML `<canvas>` dot field. The dots wander, then assemble letter by letter into the artist's name, and scatter away from your cursor.
- **Smooth scrolling** with Lenis, and scroll-driven animations with GSAP ScrollTrigger
- **About section** with floating skill cards
- **Work section** with a wireframe globe and a card pager for browsing projects
- **Project case studies** open in a full-screen "mirror glass" overlay
- **Custom cursor** and magnetic buttons
- **Glass navigation bar** that highlights the section you're currently viewing (scrollspy)
- **Contact form** that opens the visitor's email app, pre-filled with their message
- Video case studies that play inside the project overlay

## Built with

HTML5 · CSS3 · JavaScript · Canvas API · [GSAP](https://gsap.com/) + ScrollTrigger · [Lenis](https://lenis.darkroom.engineering/)

## Project structure

```
├── index.html     Single-page site
├── styles.css
├── script.js      Dot-field animation, intro timeline and all interactions
├── images/        Project images
└── videos/        Case study videos
```

## What I learned

Drawing and animating thousands of points on a canvas without slowing the page down, sampling text from a font to get the dot positions for each letter, and timing a multi-step intro with GSAP timelines.

Artwork and images belong to Sharmeen Rehman and are shared here with permission. They aren't licensed for reuse.
