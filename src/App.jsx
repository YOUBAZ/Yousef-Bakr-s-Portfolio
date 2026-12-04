import {
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  lazy,
  Suspense,
} from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import Navbar from "./components/Navbar";
import MobileMenu from "./components/MobileMenu";
import ErrorBoundary from "./components/ErrorBoundary";
import Footer from "./components/Footer";
import GridLines from "./components/ui/GridLines";
import ScrollToTop from "./components/ScrollToTop";
import SmoothScroll from "./components/SmoothScroll";
import World from "./components/world/World";
import Loading from "./components/Loading";
import ProtectedRoute from "./components/ProtectedRoute";
import { validateEnvVars } from "./utils/validateEnv";
import useTheme from "./hooks/useTheme";
import { scrollToY } from "./utils/scroll";
import { rememberTour, wantsTour } from "./components/tour/tour";

// Lazy load all page components for code splitting
const Home = lazy(() => import("./pages/Home"));
const Projects = lazy(() => import("./pages/Projects"));
const ProjectDetail = lazy(() => import("./pages/ProjectDetail"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Cv = lazy(() => import("./pages/CV"));
const BlogList = lazy(() => import("./pages/BlogList"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const NotFound = lazy(() => import("./pages/NotFound"));
const BlogEditor = lazy(() => import("./components/BlogEditor"));
const Tour = lazy(() => import("./components/tour/Tour"));

/* The first-visit tour passes these, in this order (components/tour). */
const TOUR_PAGES = [
  { name: "Home", Page: Home },
  { name: "Projects", Page: Projects },
  { name: "CV", Page: Cv },
  { name: "About", Page: About },
  { name: "Writing", Page: BlogList },
  { name: "Contact", Page: Contact },
];

/**
 * Each route fades in over the persistent world. Opacity only: a transform
 * here would trap the pinned chapters inside it.
 */
function RouteStage({ children }) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="ybz-route">
      {children}
    </div>
  );
}

/**
 * The routes, or on a first visit to the home page the tour of every page
 * (components/tour). The tour ends on the home page at its top; leaving for
 * another route ends it too.
 */
function Pages({ children }) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [touring, setTouring] = useState(() => wantsTour(pathname, search));
  const playing = touring && pathname === "/";

  const endTour = useCallback(() => setTouring(false), []);

  useEffect(() => {
    if (!touring || pathname === "/") return;
    rememberTour();
    setTouring(false);
  }, [touring, pathname]);

  // The home page opens at its top, on its own address.
  useLayoutEffect(() => {
    if (touring || pathname !== "/") return;
    scrollToY(0, { immediate: true });
    if (new URLSearchParams(search).has("tour"))
      navigate("/", { replace: true });
  }, [touring]); // eslint-disable-line react-hooks/exhaustive-deps

  if (playing) return <Tour pages={TOUR_PAGES} onEnd={endTour} />;
  return <RouteStage>{children}</RouteStage>;
}

function App() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  // Validate environment variables on mount
  useEffect(() => {
    validateEnvVars([
      "VITE_EMAILJS_SERVICE_ID",
      "VITE_EMAILJS_TEMPLATE_ID",
      "VITE_EMAILJS_PUBLIC_KEY",
    ]);
  }, []);

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen((prev) => !prev);
  };

  return (
    <ErrorBoundary>
      <Router>
        <div className="ybz-app min-h-screen bg-ink text-slate-body">
          {/* The world is behind everything and outlives route changes: the
              pages swap, the Merge Y moves to its pose for the new one. */}
          <World />
          <SmoothScroll />
          {/* Seven nav items sit before the content on every page. Without this a
              keyboard or screen-reader user tabs through all of them each time. */}
          <a href="#main" className="ybz-skip-link">
            Skip to content
          </a>

          <Navbar
            toggleMobileMenu={toggleMobileMenu}
            theme={theme}
            toggleTheme={toggleTheme}
          />

          <MobileMenu isOpen={isMobileMenuOpen} toggleMenu={toggleMobileMenu} />

          {/* pt-16 is the header strip's height, so the grid ruler hangs
              directly from its hairline. */}
          <main id="main" className="relative z-10 pt-16">
            <GridLines />
            <Suspense fallback={<Loading />}>
              <Pages>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/projects" element={<Projects />} />
                  <Route path="/projects/:id" element={<ProjectDetail />} />
                  <Route
                    path="/certificates"
                    element={<Navigate to="/cv#certificates" replace />}
                  />
                  <Route path="/about" element={<About />} />
                  <Route path="/contact" element={<Contact />} />
                  <Route
                    path="/lets-talk"
                    element={<Navigate to="/contact" replace />}
                  />
                  <Route path="/cv" element={<Cv />} />

                  {/* Blog Routes */}
                  <Route path="/blog" element={<BlogList />} />
                  <Route path="/blog/:id" element={<BlogPost />} />

                  {/* Admin Routes */}
                  <Route path="/admin/login" element={<AdminLogin />} />
                  <Route
                    path="/admin/dashboard"
                    element={
                      <ProtectedRoute>
                        <AdminDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/blog/new"
                    element={
                      <ProtectedRoute>
                        <BlogEditor mode="create" />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/blog/edit/:id"
                    element={
                      <ProtectedRoute>
                        <BlogEditor mode="edit" />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Pages>
            </Suspense>
          </main>

          <ScrollToTop />
          <Footer />
        </div>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
