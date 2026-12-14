export type Icon = "Home" | "ClipboardList" | "CalendarRange" | "Award" | "Menu" | "Users" | "Megaphone" | "BarChart3" | "BookOpen" | "Settings" | "Table2" | "FolderOpen" | "User" | "ClipboardCheck" | "CalendarClock" | "CalendarX2" | "Eye" | "UserX" | "Trophy" | "Gift" | "Disc3" | "Swords";
export type Item = { href: string; label: string; icon: Icon };

export const STUDENT_NAV: Item[] = [
  { href: "/", label: "Home", icon: "Home" },
  { href: "/tasks", label: "Tasks", icon: "ClipboardList" },
  { href: "/plan", label: "Plan", icon: "CalendarRange" },
  { href: "/marks", label: "Performance", icon: "Award" },
  { href: "/arena", label: "Class Clash", icon: "Swords" },
  { href: "/profile", label: "Profile", icon: "User" },
  { href: "/info", label: "My info", icon: "ClipboardCheck" },
  { href: "/cp", label: "Class points", icon: "Trophy" },
  { href: "/absence", label: "Absence", icon: "UserX" },
  { href: "/resources", label: "Resources", icon: "FolderOpen" },
  { href: "/announcements", label: "News", icon: "Megaphone" },
  { href: "/guide", label: "Guide", icon: "BookOpen" },
];

export const ADMIN_NAV: Item[] = [
  { href: "/admin", label: "Dashboard", icon: "Home" },
  { href: "/admin/students", label: "Students", icon: "Users" },
  { href: "/admin/assignments", label: "Tasks", icon: "ClipboardList" },
  { href: "/admin/analysis", label: "Analysis", icon: "BarChart3" },
  { href: "/admin/wheel", label: "Wheel of names", icon: "Disc3" },
  { href: "/admin/arena", label: "Class Clash", icon: "Swords" },
  { href: "/admin/cp", label: "Class points", icon: "Trophy" },
  { href: "/admin/rewards", label: "Rewards", icon: "Gift" },
  { href: "/admin/timetable", label: "Timetable", icon: "CalendarClock" },
  { href: "/admin/absences", label: "Absence & replacement", icon: "CalendarX2" },
  { href: "/admin/student-absences", label: "Student absences", icon: "UserX" },
  { href: "/admin/gradebook", label: "Gradebook", icon: "Table2" },
  { href: "/admin/assessments", label: "Assessments", icon: "Award" },
  { href: "/admin/info", label: "Info requests", icon: "ClipboardCheck" },
  { href: "/admin/announcements", label: "Announcements", icon: "Megaphone" },
  { href: "/admin/plan", label: "Lesson plan", icon: "CalendarRange" },
  { href: "/admin/resources", label: "Resources", icon: "FolderOpen" },
  { href: "/admin/student-view", label: "Student view", icon: "Eye" },
  { href: "/admin/settings", label: "Settings", icon: "Settings" },
  { href: "/admin/guide", label: "Guide", icon: "BookOpen" },
];

