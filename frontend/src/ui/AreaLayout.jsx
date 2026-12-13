import { NavLink, Outlet } from "react-router";
import { Icon } from "./Icon";

/**
 * Seller hub and admin: a title band, then lime tabs for the area's pages.
 * No tilt below this line: dashboards stay square (DESIGN.md, Storefront vs
 * dashboard).
 */
export const AreaLayout = ({ title, tabs, band = "band--highlight" }) => (
  <>
    <div className={`band ${band} pb-0`}>
      <div className="wrap flex flex-col gap-6">
        <p className="font-display text-section md:text-display leading-none">{title}</p>
        {/* overflow-x clips vertically too: pad the list so the lime tab's white ring shows, and cancel it with margin */}
        <nav aria-label={`${title} sections`} className="-mb-5 -mt-1 -mx-1 overflow-x-auto">
          <ul className="flex gap-2 pt-1 px-1 pb-6">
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
      </div>
    </div>
    <div className="pt-4">
      <Outlet />
    </div>
  </>
);
