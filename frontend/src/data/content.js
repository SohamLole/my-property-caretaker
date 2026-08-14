import {
  ShieldCheck, KeyRound, Scale, Wrench, Camera, MapPinned,
  UserX, LandPlot, Hammer, Droplets, Users, TrendingDown, Zap, Gavel,
  Building2, Landmark, Home, HeartHandshake, Briefcase, Globe2,
  ClipboardCheck, FileSignature, CalendarCheck, FileBarChart, Repeat, Search,
} from "lucide-react";

export const IMAGES = {
  mansion: "mansion",
  exterior: "exterior",
  drone: "drone",
  engineer: "engineer",
  security: "security",
  legal: "legal",
  remoteOwner: "remoteOwner",
};

export const NAV_LINKS = [
  { label: "Services", to: "/services" },
  { label: "How It Works", to: "/how-it-works" },
  { label: "Who We Serve", to: "/who-we-serve" },
  { label: "Why Us", to: "/why-choose-us" },
];

export const TRUST_STATS = [
  { value: "18+", label: "Years in Building & Litigation" },
  { value: "2,400+", label: "Inspections Completed" },
  { value: "12", label: "Cities Under Stewardship" },
  { value: "100%", label: "Documented & Reported" },
];

export const PROBLEMS = [
  { icon: UserX, title: "Illegal Occupation", desc: "Vacant homes quietly taken over while owners are away for months." },
  { icon: LandPlot, title: "Encroachment", desc: "Boundaries shifted and plots slowly consumed by neighbours." },
  { icon: Hammer, title: "Unauthorized Construction", desc: "Structures raised on your land without notice or consent." },
  { icon: Droplets, title: "Maintenance Neglect", desc: "Small maintenance issues that worsen over time, leading to costly repairs and avoidable damage." },
  { icon: Users, title: "Tenant Problems", desc: "Defaulting tenants, disputes and units held far beyond term." },
  { icon: TrendingDown, title: "Property Deterioration", desc: "Neglect that compounds into expensive, avoidable restoration." },
  { icon: Zap, title: "Utility Issues", desc: "Lapsed bills, disconnections and municipal complications." },
  { icon: Gavel, title: "Legal Delays", desc: "Small issues that escalate into years of costly litigation." },
];

export const SERVICES = [
  { icon: ShieldCheck, title: "Vacant Property Care", desc: "Scheduled inspections, upkeep and vigilant protection for homes left unattended.", image: IMAGES.exterior },
  { icon: KeyRound, title: "Rental Management", desc: "Tenant sourcing, agreements, rent collection and end-to-end tenancy oversight.", image: IMAGES.remoteOwner },
  { icon: Scale, title: "Legal Coordination", desc: "Documentation, dispute prevention and coordination with legal counsel.", image: IMAGES.legal },
  { icon: FileSignature, title: "Guardianship & Representation", desc: "Support with guardianship, representation, documentation and related property/legal coordination for persons of unsound mind.", image: IMAGES.legal },
  { icon: Wrench, title: "Maintenance", desc: "Trusted vendors, repairs and preventive care managed on your behalf.", image: IMAGES.engineer },
  { icon: Camera, title: "Security", desc: "On-ground monitoring, patrols and rapid response to any threat.", image: IMAGES.security },
  { icon: MapPinned, title: "Plot Monitoring", desc: "Boundary checks, encroachment alerts and geo-tagged site visits.", image: IMAGES.drone },
];

export const STEPS = [
  { icon: Search, title: "Property Assessment", desc: "We visit, survey and document the true condition of your asset." },
  { icon: ClipboardCheck, title: "Customized Plan", desc: "A stewardship plan tailored to your property, risks and priorities." },
  { icon: FileSignature, title: "Agreement", desc: "A transparent, accountable engagement — clear scope, clear pricing." },
  { icon: CalendarCheck, title: "Regular Visits", desc: "Scheduled, geo-tagged inspections by our trained field engineers." },
  { icon: FileBarChart, title: "Reports", desc: "Photographic reports and updates delivered straight to your dashboard." },
  { icon: Repeat, title: "Continuous Care", desc: "Ongoing protection, maintenance and representation — year after year." },
];

export const AUDIENCES = [
  { icon: Globe2, title: "NRIs", desc: "Manage Indian property confidently from anywhere in the world." },
  { icon: HeartHandshake, title: "Senior Citizens", desc: "Dependable local presence for those who cannot travel or supervise." },
  { icon: Building2, title: "Builders", desc: "Custodianship of unsold inventory and completed developments." },
  { icon: Landmark, title: "Banks", desc: "Monitoring and upkeep of mortgaged and acquired assets." },
  { icon: Briefcase, title: "Corporates", desc: "Facility oversight for distributed commercial holdings." },
  { icon: Home, title: "Housing Societies", desc: "Coordinated maintenance and compliance for shared estates." },
  { icon: Scale, title: "Trusts", desc: "Fiduciary-grade care of estate and institutional property." },
  { icon: Users, title: "Families", desc: "Ancestral homes and inheritances protected across generations." },
];

export const WHY_US = [
  { icon: Hammer, title: "Builder Experience", desc: "Founders with deep construction expertise who understand a property from the foundation up." },
  { icon: Gavel, title: "Litigation Expertise", desc: "Legal acumen to prevent disputes before they begin — and act decisively when they arise." },
  { icon: ShieldCheck, title: "One Accountable Partner", desc: "A single, named point of responsibility for everything concerning your property." },
  { icon: FileBarChart, title: "Technology Platform", desc: "Every visit, document and image captured in one transparent owner dashboard." },
  { icon: Camera, title: "Transparent Reporting", desc: "Geo-tagged, time-stamped, photographic evidence of every action we take." },
  { icon: Zap, title: "Emergency Response", desc: "Rapid, coordinated action when the unexpected happens — day or night." },
];

export const TESTIMONIALS = [
  {
    quote: "For eight years my Bengaluru apartment sat empty while I lived in Toronto. My Property Caretaker gave me something no one else could — peace of mind, in writing, every single month.",
    name: "Anitha Rao",
    role: "NRI Owner, Toronto",
  },
  {
    quote: "They caught an encroachment on my plot within days and coordinated the legal response before it became a real problem. Their builder-and-litigation background is genuinely rare.",
    name: "Vikram Shetty",
    role: "Plot Owner, Mangalore",
  },
  {
    quote: "As a bank we needed disciplined, documented monitoring of acquired assets. The reporting is meticulous. It feels like a company that has done this for decades.",
    name: "Priya Nair",
    role: "Regional Head, Asset Recovery",
  },
];

export const FAQS = [
  { q: "What exactly does a Property Steward do?", a: "We act as your trusted local representative — inspecting, protecting, maintaining and, where needed, legally representing your property when you cannot be physically present. Think of us as an accountable custodian, not a broker or a handyman service." },
  { q: "How often will my property be visited?", a: "Visit frequency is defined in your customized plan — typically fortnightly or monthly for vacant homes, with additional visits for high-risk or high-value assets. Every visit is geo-tagged and documented with photographs on your dashboard." },
  { q: "I live abroad. How do I stay informed?", a: "Everything lives in your private owner dashboard — inspection reports, photographs, documents, timelines and notifications. You review your property remotely, whenever you wish, from anywhere in the world." },
  { q: "What makes you different from a maintenance agency?", a: "Our founders come from building, construction and litigation backgrounds. We don't just fix things — we protect legal ownership, prevent disputes, and manage risk with the seriousness a premium asset deserves." },
  { q: "Can you handle legal disputes or encroachment?", a: "Yes. We coordinate documentation, act early to prevent escalation, and work alongside legal counsel to protect your interests if a dispute arises." },
  { q: "How do I get started?", a: "Book a Property Assessment. We visit your property, understand your concerns, and prepare a tailored stewardship plan and transparent agreement before any engagement begins." },
];

export const PROPERTY_TYPES = ["Villa / Independent House", "Apartment", "Plot / Land", "Commercial", "Multiple Properties", "Other"];
