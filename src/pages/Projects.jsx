import { useEffect, useMemo, useState } from "react";
import Seo from "../components/Seo";
import { siteMeta } from "../config/seo";
import { BRAND } from "../config/brand";
import { Card, Section, TextLink } from "../components/ui";
import StatementStage from "../components/stage/StatementStage";
import ProjectSlides from "../components/stage/ProjectSlides";

const Projects = () => {
  const [projects, setProjects] = useState([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const projectsSchema = useMemo(() => {
    const locale = (siteMeta.locale || "en_US").replace("_", "-");
    const baseSchema = [
      {
        "@type": "WebPage",
        "@id": `${siteMeta.siteUrl}/projects`,
        url: `${siteMeta.siteUrl}/projects`,
        name: "Projects",
        description:
          "Live systems and source-linked projects: an LMS and simulation SaaS, a bilingual course store, a university club platform, and earlier open-source builds.",
        inLanguage: locale,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${siteMeta.siteUrl}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Projects",
            item: `${siteMeta.siteUrl}/projects`,
          },
        ],
      },
    ];
    if (projects.length) {
      baseSchema.push({
        "@type": "ItemList",
        name: "Projects",
        itemListElement: projects.slice(0, 8).map((project, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: project.title,
          description: project.summary,
          url:
            (project.brief && `${siteMeta.siteUrl}/projects/${project.id}`) ||
            project.live ||
            project.repo ||
            `${siteMeta.siteUrl}/projects#${project.id ?? index + 1}`,
        })),
      });
    }
    return baseSchema;
  }, [projects]);

  useEffect(() => {
    const controller = new AbortController();

    const loadProjects = async () => {
      try {
        const response = await fetch("/data/projects.json", {
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Failed to fetch projects");
        }

        const payload = await response.json();
        setProjects(Array.isArray(payload.projects) ? payload.projects : []);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error(error);
          setLoadError("Unable to load projects right now.");
        }
      } finally {
        setIsLoadingProjects(false);
      }
    };

    loadProjects();
    return () => controller.abort();
  }, []);

  return (
    <>
      <Seo
        title="Projects"
        description="Live systems and source-linked projects: EduShift AI, AutoBusiness, MSP Tech Club, Promptopia and more. Each card routes to the running product or the repository."
        keywords={[
          "projects",
          "React portfolio",
          "Next.js projects",
          "open source",
        ]}
        url="/projects"
        schema={projectsSchema}
      />
      <StatementStage
        word="Projects"
        chapter="Projects"
        lines={["Every project", "routes to the proof."]}
        lede="Live systems link to the running product. Open-source work links to the repository. Where the code belongs to a client, the deployment is the claim."
      />

      {isLoadingProjects && (
        <div
          className="ybz-ps__wait"
          data-world="leave"
          aria-busy="true"
          aria-label="Loading the projects"
        />
      )}

      {!isLoadingProjects && projects.length > 0 && (
        <ProjectSlides projects={projects} chapter="Work" />
      )}

      {!isLoadingProjects && (loadError || projects.length === 0) && (
        <Section className="pt-0" data-world="leave">
          <Card>
            <p className="ybz-body">
              The project list did not load. The source for every project is on
              GitHub in the meantime.
            </p>
            <TextLink href={BRAND.github} className="mt-4">
              Open GitHub
            </TextLink>
          </Card>
        </Section>
      )}
    </>
  );
};

export default Projects;
