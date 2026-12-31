import { NavLink, Outlet, Link } from "react-router-dom";
import styles from "./Layout.module.css";

export function Layout() {
  return (
    <div className={styles.layout}>
      <nav className={styles.nav}>
        <Link to="/" className={styles.logo}>
          Agent Eval
        </Link>
        <div className={styles.links}>
          <NavLink to="/dashboard" className={({ isActive }) => isActive ? styles.active : ""}>
            Dashboard
          </NavLink>
          <NavLink to="/specs" className={({ isActive }) => isActive ? styles.active : ""}>
            Specs
          </NavLink>
          <NavLink to="/runs" className={({ isActive }) => isActive ? styles.active : ""}>
            Runs
          </NavLink>
          <NavLink to="/compare" className={({ isActive }) => isActive ? styles.active : ""}>
            Compare
          </NavLink>
        </div>
      </nav>
      <main className={styles.main}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <span>&copy; {new Date().getFullYear()} Pemystack</span>
      </footer>
    </div>
  );
}
