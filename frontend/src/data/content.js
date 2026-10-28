import {
  ShieldCheck, KeyRound, Scale, Wrench, Camera, MapPinned,
  UserX, LandPlot, Hammer, Droplets, Users, TrendingDown, Zap, Gavel,
  Building2, Landmark, Home, HeartHandshake, Briefcase, Globe2,
  ClipboardCheck, FileSignature, CalendarCheck, FileBarChart, Repeat, MessageCircle,
} from "lucide-react";

export const IMAGES = {
  mansion: "mansion",
  exterior: "exterior",
  drone: "drone",
  engineer: "engineer",
  security: "security",
  legal: "legal",
  remoteOwner: "remoteOwner",
  serviceLegalCoordination: "serviceLegalCoordination",
  serviceWillPlanning: "serviceWillPlanning",
  servicePrivateTrusts: "servicePrivateTrusts",
  serviceGuardianship: "serviceGuardianship",
  audienceNris: "audienceNris",
  audienceSeniorCitizens: "audienceSeniorCitizens",
  audienceBuilders: "audienceBuilders",
  audienceBanks: "audienceBanks",
  audienceCorporates: "audienceCorporates",
  audienceHousingSocieties: "audienceHousingSocieties",
  audienceTrusts: "audienceTrusts",
  audienceFamilies: "audienceFamilies",
};

export const NAV_LINKS = [
  { label: "Services", to: "/services" },
  { label: "How It Works", to: "/how-it-works" },
  { label: "Who We Serve", to: "/who-we-serve" },
  { label: "Why Us", to: "/why-choose-us" },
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
  { icon: Scale, title: "Legal Coordination", desc: "Documentation, dispute prevention and legal work handled through one accountable team.", image: IMAGES.serviceLegalCoordination },
  { icon: FileSignature, title: "Will Creation & Execution", desc: "Lawyer-led support for planning, drafting, signing formalities and the eventual execution of your wishes.", image: IMAGES.serviceWillPlanning },
  { icon: Landmark, title: "Private Trust Creation & Benefits Execution", desc: "Coordinated trust creation, documentation, asset-settlement support and execution of beneficiary benefits.", image: IMAGES.servicePrivateTrusts },
  { icon: Users, title: "Guardianship & Representation", desc: "Support with guardianship, representation, documentation and related property and legal coordination for persons who require it.", image: IMAGES.serviceGuardianship },
  { icon: Wrench, title: "Maintenance", desc: "Trusted vendors, repairs and preventive care managed on your behalf.", image: IMAGES.engineer },
  { icon: Camera, title: "Security", desc: "On-ground monitoring, patrols and rapid response to any threat.", image: IMAGES.security },
  { icon: MapPinned, title: "Plot Monitoring", desc: "Boundary checks, encroachment alerts and geo-tagged site visits.", image: IMAGES.drone },
];

export const STEPS = [
  {
    icon: MessageCircle,
    title: "Tell us what matters",
    desc: "Start with your property, location and priorities. We arrange a conversation to understand the help you need.",
    yours: "Share your location, property or legacy needs, and preferred contact details.",
    ours: "Review your enquiry and agree on the right next conversation.",
    outcome: "A clear starting point",
    scene: "enquiry",
  },
  {
    icon: ClipboardCheck,
    title: "Establish the starting point",
    desc: "For property care, we inspect the site and document its condition. For a will or trust, we map your goals and assets in a private discussion.",
    yours: "Provide access or the information relevant to your request.",
    ours: "Record conditions, risks and practical requirements; involve an advocate for legal matters.",
    outcome: "Assessment notes",
    scene: "assessment",
  },
  {
    icon: FileSignature,
    title: "Agree on a written plan",
    desc: "You receive a proposed scope covering the work, responsibilities, visit schedule where relevant, and pricing.",
    yours: "Review the proposal and approve the scope you want.",
    ours: "Set out the services, reporting and terms before work begins.",
    outcome: "An agreed scope",
    scene: "plan",
  },
  {
    icon: CalendarCheck,
    title: "Put the plan into action",
    desc: "We carry out the agreed plan, from inspections and upkeep to lawyer-led drafting and legal formalities where included.",
    yours: "Approve decisions that need your instruction.",
    ours: "Coordinate field staff, vendors and the right professionals for each task.",
    outcome: "A documented action log",
    scene: "action",
  },
  {
    icon: FileBarChart,
    title: "See what happened",
    desc: "Visits, photographs, documents and updates are recorded so you can follow the work from wherever you are.",
    yours: "Review updates and flag anything that needs attention.",
    ours: "Report completed work and raise issues that need a decision.",
    outcome: "Reports and updates",
    scene: "report",
  },
  {
    icon: Repeat,
    title: "Review, adjust and continue",
    desc: "We revisit the plan as your property, family or priorities change, then continue the agreed work.",
    yours: "Tell us what has changed or what you want to adjust.",
    ours: "Update the schedule and coordinate the next approved actions.",
    outcome: "A plan that stays current",
    scene: "review",
  },
];

export const AUDIENCES = [
  { icon: Globe2, title: "NRIs", desc: "Manage Indian property confidently from anywhere in the world." },
  { icon: HeartHandshake, title: "Senior Citizens", desc: "Dependable local presence for those who cannot travel or supervise." },
  { icon: Building2, title: "Builders", desc: "Custodianship of unsold inventory and completed developments." },
  { icon: Landmark, title: "Banks", desc: "Monitoring and upkeep of mortgaged and acquired assets." },
  { icon: Briefcase, title: "Corporates", desc: "Facility oversight for distributed commercial holdings." },
  { icon: Home, title: "Housing Societies", desc: "Coordinated maintenance and compliance for shared estates." },
  { icon: Scale, title: "Trusts", desc: "Trust creation support, benefit coordination and fiduciary-grade care of trust property." },
  { icon: Users, title: "Families", desc: "Wills, succession coordination, ancestral homes and inheritances protected across generations." },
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
  { q: "Can you help create and execute a will?", a: "Yes. We coordinate a confidential, lawyer-led process covering instructions, drafting, review, signing and witness formalities, secure record-keeping and, when required, probate or estate-administration support. The scope is tailored to your family, assets and applicable law." },
  { q: "Do you create and administer private trusts?", a: "Yes. Our team handles the agreed process, from trust planning and lawyer-led documentation to asset-settlement support and execution of approved benefits for beneficiaries. Enrolled advocates handle any legal advice, drafting or representation involved." },
  { q: "Are you a law firm?", a: "No. My Property Caretaker is a property stewardship company with builders and lawyers working together on one team. We manage your matter from start to finish; enrolled advocates handle legal advice, drafting and representation when those steps are included." },
  { q: "How do I get started?", a: "Book an initial consultation. We understand your property, family priorities and concerns, then prepare a tailored next-step plan and transparent scope before any engagement begins." },
];

export const PROPERTY_TYPES = [
  "Villa / Independent House",
  "Apartment",
  "Plot / Land",
  "Commercial Property",
  "Multiple Properties",
  "Family Assets / Estate",
  "Trust Property",
  "Not Sure Yet",
];
