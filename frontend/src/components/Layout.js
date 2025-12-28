import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Home, ClipboardList, Calendar, Users, FileText, LogOut, Menu, User, ChevronRight, Bell, Video, Award, Package, CalendarCheck, Settings, GitBranch, Target, HelpCircle, Inbox } from "lucide-react";

const roleLabels = {
  hso: "Health Service Officer",
  pod: "POD Leader",
  supervisor: "Supervisor",
  manager: "Leader",
  super_admin: "Super Admin",
};

const Layout = ({ children, title }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Hide Emergent branding badge
  useEffect(() => {
    const hideBadge = () => {
      const badge = document.getElementById('emergent-badge');
      if (badge) {
        badge.style.display = 'none';
      }
      // Also hide any link with emergent.sh that is fixed positioned
      document.querySelectorAll('a[href*="emergent.sh"]').forEach(el => {
        if (el.style.position === 'fixed' || window.getComputedStyle(el).position === 'fixed') {
          el.style.display = 'none';
        }
      });
    };
    
    // Run immediately
    hideBadge();
    
    // Run again after a short delay to catch dynamically injected elements
    const timeoutId = setTimeout(hideBadge, 500);
    const timeoutId2 = setTimeout(hideBadge, 1500);
    
    // Also use MutationObserver to detect when the badge is added
    const observer = new MutationObserver(hideBadge);
    observer.observe(document.body, { childList: true, subtree: true });
    
    return () => {
      clearTimeout(timeoutId);
      clearTimeout(timeoutId2);
      observer.disconnect();
    };
  }, []);

  const getNavItems = () => {
    switch (user?.role) {
      case "hso":
        return [
          { icon: Home, label: "Dashboard", path: "/hso" },
          { icon: ClipboardList, label: "Survey", path: "/hso/survey" },
          { icon: FileText, label: "My Work", path: "/hso/my-surveys" },
          { icon: HelpCircle, label: "Help", path: "/support" },
        ];
      case "pod":
        return [
          { icon: Home, label: "Dashboard", path: "/pod" },
          { icon: ClipboardList, label: "Survey", path: "/hso/survey" },
          { icon: FileText, label: "Records", path: "/hso/my-surveys" },
          { icon: HelpCircle, label: "Help", path: "/support" },
        ];
      case "supervisor":
        return [
          { icon: Home, label: "Dashboard", path: "/supervisor" },
          { icon: GitBranch, label: "Team Tree", path: "/team-tree" },
          { icon: CalendarCheck, label: "Follow-ups", path: "/hso/follow-ups" },
          { icon: FileText, label: "Reports", path: "/admin/reports" },
          { icon: Bell, label: "Offers", path: "/offers" },
          { icon: Video, label: "Training", path: "/training" },
          { icon: Award, label: "Performers", path: "/performers" },
          { icon: HelpCircle, label: "Help", path: "/support" },
        ];
      case "manager":
        return [
          { icon: Home, label: "Dashboard", path: "/manager" },
          { icon: GitBranch, label: "Team Tree", path: "/team-tree" },
          { icon: FileText, label: "Reports", path: "/admin/reports" },
          { icon: Bell, label: "Offers", path: "/offers" },
          { icon: Video, label: "Training", path: "/training" },
          { icon: Award, label: "Performers", path: "/performers" },
          { icon: HelpCircle, label: "Help", path: "/support" },
        ];
      case "super_admin":
        return [
          { icon: Home, label: "Dashboard", path: "/admin" },
          { icon: Users, label: "Users", path: "/admin/users" },
          { icon: GitBranch, label: "Team Tree", path: "/team-tree" },
          { icon: Package, label: "Products", path: "/admin/products" },
          { icon: Target, label: "Points", path: "/admin/points" },
          { icon: FileText, label: "Reports", path: "/admin/reports" },
          { icon: Bell, label: "Offers", path: "/offers" },
          { icon: Video, label: "Training", path: "/training" },
          { icon: Award, label: "Performers", path: "/performers" },
          { icon: Inbox, label: "Support", path: "/admin/support" },
        ];
      default:
        return [];
    }
  };

  const navItems = getNavItems();
  const isMobile = user?.role === "hso" || user?.role === "pod";

  return (
    <div className={`min-h-screen bg-background ${isMobile ? "pb-20" : ""}`}>
      <header className="sticky top-0 z-40 glass border-b border-border/60">
        <div className="flex items-center justify-between px-4 md:px-6 h-16">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="Orgalive" className="w-10 h-10 object-contain" />
            <div className="hidden sm:block">
              <h1 className="font-semibold text-foreground">Orgalive Health</h1>
              <p className="text-xs text-muted-foreground">{roleLabels[user?.role] || "User"}</p>
            </div>
          </div>

          {title && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground hidden sm:inline">Dashboard</span>
              <ChevronRight className="w-4 h-4 text-muted-foreground hidden sm:inline" />
              <span className="font-medium">{title}</span>
            </div>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-2" data-testid="user-menu-trigger">
                <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
                  <User className="w-4 h-4 text-primary" />
                </div>
                <span className="hidden sm:inline">{user?.name}</span>
                <Menu className="w-4 h-4 sm:hidden" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2 py-1.5 border-b">
                <p className="font-medium">{user?.name}</p>
                <p className="text-xs text-muted-foreground">{user?.mobile}</p>
                <p className="text-xs text-primary font-medium mt-1">{roleLabels[user?.role]}</p>
              </div>
              <DropdownMenuItem onClick={logout} className="text-destructive cursor-pointer" data-testid="logout-btn">
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {!isMobile && (
        <aside className="fixed left-0 top-16 bottom-0 w-64 border-r border-border/60 bg-card p-4 hidden lg:block overflow-y-auto">
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"}`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>
      )}

      <main className={`${!isMobile ? "lg:ml-64" : ""}`}>
        <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto">{children}</div>
      </main>

      {isMobile && (
        <nav className="bottom-nav" data-testid="mobile-nav">
          <div className="flex justify-around py-2">
            {navItems.slice(0, 4).map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  data-testid={`mobile-nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                  className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-colors ${isActive ? "text-primary" : "text-muted-foreground"}`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? "text-primary" : ""}`} />
                  <span className="text-xs font-medium">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};

export default Layout;
