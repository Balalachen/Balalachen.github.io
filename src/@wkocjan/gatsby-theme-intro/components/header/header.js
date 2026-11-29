import { Link } from "gatsby"
import { string } from "prop-types"
import React from "react"
import { IoIosSunny, IoIosMoon } from "react-icons/io"
import { ProfileType } from "../../types"
import useDarkMode from "../../hooks/useDarkMode"

const NAV_ITEMS = [
  {
    key: "profile",
    to: "/",
    label: "Profile",
    icon: (
      <svg
        className="w-4 h-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 6h16M4 12h16M4 18h10"
        />
      </svg>
    ),
  },
  {
    key: "showcase",
    to: "/showcase",
    label: "Showcase",
    icon: (
      <svg
        className="w-4 h-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
]

function DarkModeBtn() {
  const [colorTheme, setTheme] = useDarkMode()

  return (
    <span className="inline-flex items-center px-1">
      <IoIosSunny
        className={`w-5 h-5 lg:w-4 lg:h-4 transition-all duration-200 text-lead dark:text-lead-dark ${
          colorTheme === "dark" ? "opacity-100" : "opacity-25"
        }`}
      />
      <button
        name="darkModeBtn"
        id="darkModeBtn"
        role="switch"
        className={`inline-flex items-center px-0.5 mx-1 rounded-full w-11 h-6 lg:w-10 lg:h-5 transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-white focus-visible:ring-gray-500 focus:outline-none ${
          colorTheme === "dark" ? "bg-lead" : "bg-lead-dark"
        }`}
        aria-checked={colorTheme === "dark"}
        onClick={() => setTheme(colorTheme)}
      >
        <span className="sr-only">Toggle dark mode</span>
        <span
          className={`bg-white rounded-full w-5 h-5 lg:w-4 lg:h-4 transition-all duration-200 ${
            colorTheme === "dark" ? "ml-0" : "ml-5"
          }`}
        ></span>
      </button>
      <IoIosMoon
        className={`w-5 h-5 lg:w-4 lg:h-4 transition-all duration-200 text-lead dark:text-lead-dark ${
          colorTheme === "dark" ? "opacity-25" : "opacity-100"
        }`}
      />
    </span>
  )
}

const Header = ({ initials, activePage = "profile" }) => (
  <header className="flex items-center justify-between p-4 lg:px-8">
    <Link
      to="/"
      aria-label="Home"
      className="inline-flex w-14 h-14 lg:mt-2 font-header font-bold text-xl justify-center items-center text-center text-front dark:text-front-dark border-2 border-solid border-front dark:border-front-dark rounded-full hover:opacity-75 transition-all duration-300"
    >
      {initials}
    </Link>

    <div className="flex items-center lg:mt-2">
      <nav
        aria-label="Site views"
        className="flex items-center p-1 rounded border border-line dark:border-line-dark bg-back-light dark:bg-back-light-dark transition-colors duration-500"
      >
        {NAV_ITEMS.map((item, idx) => {
          const isActive = activePage === item.key
          return (
            <Link
              key={item.key}
              to={item.to}
              aria-label={item.label}
              aria-current={isActive ? "page" : undefined}
              title={item.label}
              className={`icon-tooltip-wrap inline-flex items-center justify-center w-9 h-9 rounded transition-colors duration-200 ${
                idx > 0 ? "ml-1" : ""
              } ${
                isActive
                  ? "bg-lead dark:bg-lead-dark text-lead-text dark:text-lead-text-dark"
                  : "text-front dark:text-front-dark opacity-60 hover:opacity-100"
              }`}
            >
              {item.icon}
              <span className="icon-tooltip bg-front text-back-light dark:bg-front-dark dark:text-back-light-dark font-header font-medium shadow-sm">
                {item.label}
              </span>
            </Link>
          )
        })}
      </nav>

      <span
        className="h-6 border-l border-line dark:border-line-dark mx-3 opacity-75"
        aria-hidden="true"
      />

      <DarkModeBtn />
    </div>
  </header>
)

Header.propTypes = {
  initials: ProfileType.initials,
  activePage: string,
}

export default Header
