import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Linkedin,
  Loader2,
  Share2,
  Twitter,
} from "lucide-react";
import BlogContent from "../components/BlogContent";
import Seo from "../components/Seo";
import { startArticleMotion } from "../components/writing/article";
import { BRAND } from "../config/brand";
import {
  formatDate,
  formatDateISO,
  getBlogPosts,
  getRelatedPosts,
} from "../utils/blogUtils";
import { scrollToY } from "../utils/scroll";
import {
  Button,
  Card,
  CoverImage,
  PageHeader,
  Section,
  StackLine,
  TextLink,
} from "../components/ui";

/**
 * One article. The text is flat and stays still: it is there to be read. What
 * moves is around it (components/writing/article.js, THE ARTICLE in
 * index.css): the cover leans back like a standing sheet and lies flat as the
 * reading starts, a line under the header strip shows how much has been read,
 * an outline keeps the place and jumps to a section, and the next article
 * turns in at the end as a page to open.
 */

const HEADER = 64;
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/* The article's sections, as a list of links. */
const Outline = ({ items, active, onGo }) => (
  <ol className="ybz-ar__sections">
    {items.map((item) => (
      <li key={item.id}>
        <a
          href={`#${item.id}`}
          aria-current={item.id === active ? "location" : undefined}
          onClick={(event) => onGo(event, item.id)}
        >
          {item.text}
        </a>
      </li>
    ))}
  </ol>
);

const BlogPost = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const [blog, setBlog] = useState(null);
  const [next, setNext] = useState(null);
  const [related, setRelated] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const [outline, setOutline] = useState([]);
  const [section, setSection] = useState(null);

  useEffect(() => {
    let gone = false;
    const load = async () => {
      setIsLoading(true);
      const posts = await getBlogPosts();
      if (gone) return;
      const index = posts.findIndex((post) => post.id === id);
      if (index < 0) {
        navigate("/blog");
        return;
      }
      const found = posts[index];
      // The next one down the line: the next older article, then round again.
      const after = posts.length > 1 ? posts[(index + 1) % posts.length] : null;
      setBlog(found);
      setNext(after);
      setRelated(
        getRelatedPosts(found, posts, 3).filter((p) => p.id !== after?.id)
      );
      setShowShareMenu(false);
      setIsLoading(false);
      window.scrollTo(0, 0);
    };
    load();
    return () => {
      gone = true;
    };
  }, [id, navigate]);

  /* Once the article is in the page: name its sections, then start. */
  useEffect(() => {
    if (!blog || isLoading) return undefined;
    const root = rootRef.current;
    // BlogContent names each section; two with the same title are told apart.
    const used = new Set();
    const heads = [...root.querySelectorAll(".ybz-ar__text h2")];
    heads.forEach((head, i) => {
      let name = head.id || slug(head.textContent) || `section-${i + 1}`;
      while (used.has(name)) name += "-2";
      used.add(name);
      head.id = name;
    });
    setOutline(heads.map((head) => ({ id: head.id, text: head.textContent })));
    setSection(null);

    // A link to a section lands on it.
    const wanted = document.getElementById(window.location.hash.slice(1));
    const landing =
      wanted && heads.includes(wanted)
        ? window.setTimeout(() => {
            // Natively: the smooth scroller has not measured the article yet.
            window.scrollTo({
              top:
                wanted.getBoundingClientRect().top +
                window.scrollY -
                HEADER -
                32,
              behavior: "instant",
            });
          }, 160)
        : 0;
    const stop = startArticleMotion(root, { onHeading: setSection });
    return () => {
      window.clearTimeout(landing);
      stop();
    };
  }, [blog, isLoading]);

  const goToSection = (event, name) => {
    const head = document.getElementById(name);
    if (!head) return;
    event.preventDefault();
    scrollToY(head.getBoundingClientRect().top + window.scrollY - HEADER - 32);
    window.history.replaceState(null, "", `#${name}`);
  };

  const handleShare = (platform) => {
    const url = window.location.href;
    const shareUrl =
      platform === "twitter"
        ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(blog.title)}&url=${encodeURIComponent(url)}`
        : `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    window.open(shareUrl, "_blank", "width=600,height=400");
    setShowShareMenu(false);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setShowShareMenu(false);
    }
  };

  if (isLoading) {
    return (
      <div
        role="status"
        className="flex min-h-screen items-center justify-center text-muted"
      >
        <Loader2
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
          className="animate-spin"
        />
        <span className="sr-only">Loading article</span>
      </div>
    );
  }

  if (!blog) {
    return null;
  }

  // Create structured data for SEO. Seo.jsx wraps this in the @graph, so the
  // @context belongs there rather than here.
  const structuredData = {
    "@type": "BlogPosting",
    headline: blog.title,
    description: blog.description,
    image: blog.featuredImage
      ? `https://yousef-bakr-s-portfolio.vercel.app${blog.featuredImage}`
      : undefined,
    datePublished: formatDateISO(blog.publishDate),
    dateModified: formatDateISO(blog.lastModified),
    author: {
      "@type": "Person",
      name: blog.author,
    },
    publisher: {
      "@type": "Person",
      name: "Yousef Bakr",
    },
    keywords: blog.tags?.join(", "),
  };

  const shareItems = [
    {
      label: "Share on Twitter",
      icon: Twitter,
      onClick: () => handleShare("twitter"),
    },
    {
      label: "Share on LinkedIn",
      icon: Linkedin,
      onClick: () => handleShare("linkedin"),
    },
    {
      label: copied ? "Link copied" : "Copy link",
      icon: copied ? Check : Share2,
      onClick: copyLink,
    },
  ];

  return (
    <div className="ybz-ar" ref={rootRef} key={blog.id}>
      <Seo
        title={blog.seo?.metaTitle || blog.title}
        description={blog.seo?.metaDescription || blog.description}
        keywords={blog.seo?.keywords || blog.tags}
        url={`/blog/${blog.id}`}
        image={blog.seo?.ogImage || blog.featuredImage}
        type="article"
        publishDate={formatDateISO(blog.publishDate)}
        lastModified={formatDateISO(blog.lastModified)}
        author={blog.author}
        schema={structuredData}
      />

      {/* How much has been read, on the header strip. */}
      <div className="ybz-ar__progress" aria-hidden="true">
        <span />
      </div>

      <PageHeader eyebrow="Writing" title={blog.title} lede={blog.description}>
        <p className="ybz-source mt-6">
          <time dateTime={formatDateISO(blog.publishDate)}>
            {formatDate(blog.publishDate)}
          </time>
          {" · "}
          {blog.readTime} min read
          {" · "}
          By <span className="text-bone">{blog.author}</span>
        </p>
        {blog.tags && blog.tags.length > 0 && (
          <StackLine items={blog.tags} className="mt-2" />
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button
            to="/blog"
            variant="secondary"
            size="sm"
            icon={ArrowLeft}
            iconPosition="start"
          >
            All writing
          </Button>

          <div className="relative">
            <Button
              variant="secondary"
              size="sm"
              icon={Share2}
              iconPosition="start"
              aria-expanded={showShareMenu}
              aria-haspopup="true"
              onClick={() => setShowShareMenu(!showShareMenu)}
            >
              Share
            </Button>

            {showShareMenu && (
              <div className="ybz-card absolute left-0 top-full z-10 mt-2 min-w-56 overflow-hidden py-1">
                {shareItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onClick}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-bone transition-colors duration-150 hover:bg-obsidian"
                    >
                      <Icon
                        size={16}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className="text-accent"
                      />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </PageHeader>

      <Section className="pt-0">
        <div className="ybz-ar__grid">
          <article className="ybz-ar__article">
            {blog.featuredImage && (
              <div className="ybz-ar__cover">
                <div className="ybz-ar__sheet">
                  <CoverImage
                    src={blog.featuredImage}
                    alt={blog.title}
                    fallback="/images/blog/default.png"
                  />
                </div>
              </div>
            )}

            {/* Below 1280px the outline is folded above the text. */}
            {outline.length > 1 && (
              <details className="ybz-ar__fold group">
                <summary className="ybz-link min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  In this article ({outline.length} sections)
                </summary>
                <nav aria-label="In this article" className="mt-4">
                  <Outline
                    items={outline}
                    active={section}
                    onGo={goToSection}
                  />
                </nav>
              </details>
            )}

            <div className="ybz-ar__text">
              <BlogContent content={blog.content} />
            </div>

            <Card className="mt-12">
              <h2 className="ybz-title">Written by {blog.author}</h2>
              <p className="ybz-meta mt-1">{BRAND.role}</p>
            </Card>
          </article>

          {outline.length > 1 && (
            <nav className="ybz-ar__outline" aria-label="In this article">
              <p className="ybz-meta">In this article</p>
              <Outline items={outline} active={section} onGo={goToSection} />
            </nav>
          )}
        </div>
      </Section>

      {next && (
        <section className="ybz-ar__next" data-reveal>
          <div className="ybz-ar__next-copy">
            <p className="ybz-section-strip">
              <span className="ybz-section-strip__num" aria-hidden="true" />
              <span>Next in the line</span>
              <span className="ybz-section-strip__line" aria-hidden="true" />
            </p>
            <p className="ybz-meta mt-6">
              <time dateTime={formatDateISO(next.publishDate)}>
                {formatDate(next.publishDate)}
              </time>
              {" · "}
              {next.readTime} min read
            </p>
            <h2 className="ybz-display-2 mt-2">
              <Link to={`/blog/${next.id}`}>{next.title}</Link>
            </h2>
            <p className="ybz-body mt-4 max-w-xl">{next.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button to={`/blog/${next.id}`} icon={ArrowRight}>
                Read the next article
              </Button>
              <Button to="/blog" variant="secondary">
                All writing
              </Button>
            </div>

            {related.length > 0 && (
              <div className="ybz-ar__related">
                <p className="ybz-meta">Related</p>
                <ul>
                  {related.map((post) => (
                    <li key={post.id}>
                      <TextLink to={`/blog/${post.id}`}>{post.title}</TextLink>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="ybz-ar__next-stage" aria-hidden="true">
            <Link
              to={`/blog/${next.id}`}
              className="ybz-ar__next-page"
              tabIndex={-1}
            >
              <CoverImage
                src={next.featuredImage || "/images/blog/default.png"}
                alt=""
                fallback="/images/blog/default.png"
              />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
};

export default BlogPost;
