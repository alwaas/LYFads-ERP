import { useNavigate, useLocation, Link } from "react-router-dom";
import { ArrowLeft, LayoutDashboard, ChevronRight } from "lucide-react";
import HeaderActions from "./HeaderActions";

function Header() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const isDashboard = pathname === "/" || pathname === "/dashboard";
  const pathParts = pathname.split("/").filter(Boolean);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-2xs">
      <div className="flex items-center justify-between px-6 py-3.5">
        <div className="flex items-center gap-3">
          {/* Quick Back Button */}
          <button
            type="button"
            onClick={() => navigate(-1)}
            title="Go to previous page"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition cursor-pointer shadow-2xs hover:border-slate-300"
          >
            <ArrowLeft size={14} className="text-slate-600" />
            <span>Back</span>
          </button>

          {/* Direct Dashboard Button */}
          <Link
            to="/dashboard"
            title="Go directly to Dashboard"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition cursor-pointer shadow-2xs ${
              isDashboard
                ? "bg-blue-50 border-blue-200 text-blue-700"
                : "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:border-slate-300"
            }`}
          >
            <LayoutDashboard
              size={14}
              className={isDashboard ? "text-blue-600" : "text-slate-600"}
            />
            <span>Dashboard</span>
          </Link>

          {/* Breadcrumb Path Divider & Links */}
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400 pl-2 border-l border-slate-200">
            <Link to="/dashboard" className="hover:text-slate-700 transition">
              Home
            </Link>
            {pathParts.map((part, index) => {
              const url = `/${pathParts.slice(0, index + 1).join("/")}`;
              const isLast = index === pathParts.length - 1;
              const formattedName =
                part.charAt(0).toUpperCase() +
                part.slice(1).replaceAll("-", " ");

              return (
                <div key={url} className="flex items-center gap-1.5">
                  <ChevronRight size={12} className="text-slate-300" />
                  {isLast ? (
                    <span className="font-semibold text-slate-800">
                      {formattedName}
                    </span>
                  ) : (
                    <Link
                      to={url}
                      className="hover:text-slate-700 transition"
                    >
                      {formattedName}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <HeaderActions />
      </div>
    </header>
  );
}

export default Header;