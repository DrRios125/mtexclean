import type { LucideIcon } from "lucide-react";
import {
  BellRing,
  Building2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  MapPinned,
  Plus,
  Settings,
  UserPlus,
  Users,
} from "lucide-react";

export interface AppNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  disabled?: boolean;
}

export interface HeaderAction {
  label: string;
  href: string;
  icon: LucideIcon;
  disabled?: boolean;
}

export const primaryNavItems: AppNavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Walkthroughs", href: "/walkthroughs", icon: ClipboardList },
  { label: "Proposals", href: "/proposals", icon: FileText },
  { label: "Clients", href: "/clients", icon: Building2 },
  { label: "Contacts", href: "/contacts", icon: Users },
  { label: "Locations", href: "/locations", icon: MapPinned },
  { label: "Settings", href: "/settings", icon: Settings },
];

export const futureNavItems: AppNavItem[] = [
  { label: "Reminders", href: "/reminders", icon: BellRing, disabled: true },
];

export function getPageMeta(pathname: string): {
  title: string;
  description: string;
  actions: HeaderAction[];
} {
  const segments = pathname.split("/").filter(Boolean);

  if (segments[0] === "clients") {
    if (segments[1] === "new") {
      return {
        title: "New Client",
        description: "Capture the company profile before the walkthrough starts.",
        actions: [],
      };
    }

    if (segments[2] === "edit" && segments[1]) {
      return {
        title: "Edit Client",
        description: "Update account details, notes, and source information.",
        actions: [
          {
            label: "View Client",
            href: `/clients/${segments[1]}`,
            icon: Building2,
          },
        ],
      };
    }

    if (segments[1]) {
      return {
        title: "Client Profile",
        description: "Review contacts, locations, and recent account activity.",
        actions: [
          {
            label: "Edit Client",
            href: `/clients/${segments[1]}/edit`,
            icon: Building2,
          },
          {
            label: "Add Contact",
            href: `/contacts/new?clientId=${segments[1]}`,
            icon: UserPlus,
          },
          {
            label: "Add Location",
            href: `/locations/new?clientId=${segments[1]}`,
            icon: MapPinned,
          },
          {
            label: "New Walkthrough",
            href: `/walkthroughs/new?clientId=${segments[1]}`,
            icon: ClipboardList,
          },
        ],
      };
    }

    return {
      title: "Clients",
      description: "Manage company accounts and prepare each site for future proposals.",
      actions: [{ label: "New Client", href: "/clients/new", icon: Plus }],
    };
  }

  if (segments[0] === "contacts") {
    if (segments[1] === "new") {
      return {
        title: "New Contact",
        description: "Add the people you will coordinate with in the field.",
        actions: [],
      };
    }

    if (segments[2] === "edit" && segments[1]) {
      return {
        title: "Edit Contact",
        description: "Keep primary communication details current for each client.",
        actions: [],
      };
    }

    return {
      title: "Contacts",
      description: "Track decision-makers, managers, and primary site contacts.",
      actions: [{ label: "New Contact", href: "/contacts/new", icon: UserPlus }],
    };
  }

  if (segments[0] === "locations") {
    if (segments[1] === "new") {
      return {
        title: "New Location",
        description: "Capture site details so walkthroughs can start fast later.",
        actions: [],
      };
    }

    if (segments[2] === "edit" && segments[1]) {
      return {
        title: "Edit Location",
        description: "Refine address, building type, and site notes.",
        actions: [],
      };
    }

    return {
      title: "Locations",
      description: "Organize service addresses and property context for every client.",
      actions: [{ label: "New Location", href: "/locations/new", icon: MapPinned }],
    };
  }

  if (segments[0] === "walkthroughs") {
    if (segments[1] === "new") {
      return {
        title: "New Walkthrough",
        description: "Select the site, capture conditions, and build the internal quote draft.",
        actions: [],
      };
    }

    if (segments[1]) {
      return {
        title: "Walkthrough Workspace",
        description: "Capture field observations, pricing guidance, and review readiness for proposal.",
        actions: [],
      };
    }

    return {
      title: "Walkthroughs",
      description: "Resume draft walkthroughs fast and move completed site visits toward proposal readiness.",
      actions: [{ label: "New Walkthrough", href: "/walkthroughs/new", icon: ClipboardList }],
    };
  }

  if (segments[0] === "proposals") {
    if (segments[1] === "new") {
      return {
        title: "Create Proposal",
        description: "Start a proposal draft from a walkthrough and carry forward scope, pricing, and terms context.",
        actions: [],
      };
    }

    if (segments[1]) {
      return {
        title: "Proposal Workspace",
        description: "Refine the proposal draft, manage versions, set status, and prepare clean output for PDF generation.",
        actions: [
          {
            label: "New Proposal",
            href: "/proposals/new",
            icon: Plus,
          },
        ],
      };
    }

    return {
      title: "Proposals",
      description: "Manage proposal drafts, version history, statuses, and follow-up reminders.",
      actions: [{ label: "New Proposal", href: "/proposals/new", icon: Plus }],
    };
  }

  if (segments[0] === "settings") {
    return {
      title: "Settings",
      description:
        "Configure brand defaults, reusable service data, authenticated workspace sync, and backup recovery tools.",
      actions: [],
    };
  }

  return {
    title: "Dashboard",
    description: "Quick access to field-ready account setup and recent device activity.",
    actions: [
      { label: "New Client", href: "/clients/new", icon: Plus },
      { label: "New Contact", href: "/contacts/new", icon: UserPlus },
      { label: "New Location", href: "/locations/new", icon: MapPinned },
    ],
  };
}
