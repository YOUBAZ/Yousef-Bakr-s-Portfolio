import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import Seo from "../components/Seo";
import Corridor from "../components/writing/Corridor";
import { getBlogPosts } from "../utils/blogUtils";
import { PageHeader, Section } from "../components/ui";

/**
 * The writing index: the articles as a corridor of pages to walk through
 * (components/writing/Corridor), which also carries the page's title. While
 * the articles load, and if there are none, the plain page header stands in.
 */
const TITLE = "Notes on AI systems, DevOps and architecture.";

const BlogList = () => {
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let gone = false;
    getBlogPosts().then((loaded) => {
      if (gone) return;
      setPosts(loaded);
      setIsLoading(false);
    });
    return () => {
      gone = true;
    };
  }, []);

  return (
    <div data-world-end="off">
      <Seo
        title="Writing"
        description="The decisions rather than the tools — why a boundary went where it went, what it cost when it went in the wrong place, and what the traces looked like afterwards."
        keywords={[
          "architecture decisions",
          "system design",
          "trade-offs",
          "NestJS",
          "Next.js",
        ]}
        url="/blog"
      />

      {posts.length > 0 ? (
        <Corridor posts={posts} chapter="Writing" />
      ) : (
        <>
          <PageHeader eyebrow="Writing" title={TITLE} />
          <Section className="pt-0">
            {isLoading ? (
              <div
                role="status"
                className="flex items-center justify-center py-20 text-muted"
              >
                <Loader2
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                  className="animate-spin"
                />
                <span className="sr-only">Loading articles</span>
              </div>
            ) : (
              <p className="ybz-body">Nothing is published here yet.</p>
            )}
          </Section>
        </>
      )}
    </div>
  );
};

export default BlogList;
