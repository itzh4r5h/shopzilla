import { NavLink, Outlet } from "react-router";
import { Icon } from "./Icon";

/**
 * Seller hub and admin: a title card inside the page width, then the area's
 * tabs in the same card. No tilt: dashboards stay square (DESIGN.md,
 * Storefront vs dashboard).
 */
export const AreaLayout = ({ title, tabs, tone = "card--highlight" }) => (
  <>
    <div className="wrap pt-8">
      <header className={`card ${tone} p-6 md:p-8 flex flex-col gap-5`}>
        <p className="font-display text-section md:text-display leading-none">{title}</p>
        {/* phones scroll the tabs, wider screens wrap them. overflow-x clips vertically too: pad the list so the selected tab's ring shows, and cancel it with margin */}
        <nav aria-label={`${title} sections`} className="-m-1 overflow-x-auto md:overflow-visible">
          <ul className="flex md:flex-wrap gap-2 p-1">
            {tabs.map(({ to, label, icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className="tab">
                  <Icon as={icon} size={16} />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
    </div>
    <div className="pt-4">
      <Outlet />
    </div>
  </>
);
