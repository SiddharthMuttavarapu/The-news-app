import type { CampusEvent, Club } from "@/types/database";

const hoursFromNow = (h: number) =>
  new Date(Date.now() + h * 60 * 60 * 1000).toISOString();

const daysFromNow = (d: number) =>
  new Date(Date.now() + d * 24 * 60 * 60 * 1000).toISOString();

export const DEMO_CLUBS: Club[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    name: "ACM Student Chapter",
    slug: "acm-amrita-chennai",
    short_code: "ACM",
    description:
      "Flagship computing society driving competitive programming, systems research, and campus hackathons at Vengal.",
    accent_color: "#9E1B32",
    created_at: daysFromNow(-60),
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    name: "IEEE Student Branch",
    slug: "ieee-chennai",
    short_code: "IEEE",
    description:
      "Hardware prototyping, robotics, embedded systems, and technical symposia across engineering disciplines.",
    accent_color: "#0F766E",
    created_at: daysFromNow(-60),
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    name: "Amrita CyberNation",
    slug: "cybernation",
    short_code: "CYBER",
    description:
      "Offensive security, CTF challenges, digital forensics, and secure infrastructure workshops.",
    accent_color: "#B45309",
    created_at: daysFromNow(-60),
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    name: "Kalaasangam Cultural Collective",
    slug: "kalaasangam",
    short_code: "KALA",
    description:
      "Music, theatre, classical & contemporary dance, and annual campus cultural showcases.",
    accent_color: "#9E1B32",
    created_at: daysFromNow(-60),
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    name: "Amrita Aero & Robotics Guild",
    slug: "aero-robotics",
    short_code: "AERO",
    description:
      "Autonomous drones, rover fabrication, and aeromodelling engineering sprints.",
    accent_color: "#1D4ED8",
    created_at: daysFromNow(-60),
  },
  {
    id: "11111111-1111-4111-8111-111111111106",
    name: "Campus Athletics & Sports Council",
    slug: "athletics-council",
    short_code: "SPORTS",
    description:
      "Inter-departmental tournaments, track meets, badminton, basketball, and fitness leagues.",
    accent_color: "#15803D",
    created_at: daysFromNow(-60),
  },
];

const clubMap = new Map(DEMO_CLUBS.map((c) => [c.id, c]));

export function getDemoEvents(): CampusEvent[] {
  return [
    {
      id: "22222222-2222-4222-8222-222222222201",
      slug: "tantrotsav-winter-hackathon-2026",
      title: "Tantrotsav 24-Hour Civic AI Hackathon",
      club_id: "11111111-1111-4111-8111-111111111101",
      club: clubMap.get("11111111-1111-4111-8111-111111111101"),
      category: "Hackathon",
      event_date: daysFromNow(-4),
      registration_deadline: daysFromNow(-6),
      venue: "Academic Block B · 3rd Floor Innovation Lab",
      poster_url:
        "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1400&q=80",
      description:
        "Twenty-four hours of uninterrupted systems building focused on sustainable transit, smart campus energy telemetry, and accessible Tamil-English civic interfaces.\n\nRules & Format:\n• Teams of 2 to 4 students across any B.Tech or M.Tech cohort.\n• All repositories must be initialized after the opening keynote.\n• Mid-night mentoring checkpoints with alumni engineers from Chennai and Bengaluru.\n• Final 5-minute live hardware/software demos before the jury panel.",
      registration_url: "https://forms.office.com/r/amrita-tantrotsav-hack",
      has_recap: true,
      recap_headline:
        "Team KaveriGrid Claims Top Prize with Offline Campus Microgrid Predictor",
      recap_writeup:
        "Forty-two teams checked into Block B at 09:00 AM on Friday, turning the third-floor wing into a nonstop prototyping floor for 24 hours straight. Rather than pitch decks, the jury demanded live deployments tested against real campus shuttle and hostel load datasets.\n\nAt the 03:00 AM architecture review, 14 teams pivoted away from cloud-heavy wrappers toward edge inference models running directly on Raspberry Pi nodes. The winning build, KaveriGrid, demonstrated a sub-second load-shedding alert dashboard built in Rust and Next.js.\n\nIndustry mentors from Zoho and Freshworks stayed through Saturday morning to audit codebases and issue three fast-track summer internship interviews on the spot.",
      winners_list: [
        {
          position: "1st Place · Rs. 25,000",
          name: "Team KaveriGrid",
          detail: "Ananya R., Karthik S., Pranav V. (CSE III)",
        },
        {
          position: "2nd Place · Rs. 15,000",
          name: "Team VengalPulse",
          detail: "Divya M., Rohith K. (ECE & AI II)",
        },
        {
          position: "Best Hardware Integration",
          name: "NodeZero",
          detail: "Harish B., Sneha L. (EEE III)",
        },
      ],
      during_photos: [
        "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1400&q=80",
        "https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1400&q=80",
      ],
      after_photos: [
        "https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1400&q=80",
        "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80",
      ],
      recap_published_at: hoursFromNow(-6),
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
      created_by: null,
      updated_by: null,
      created_at: daysFromNow(-12),
      updated_at: hoursFromNow(-6),
    },
    {
      id: "22222222-2222-4222-8222-222222222202",
      slug: "chennai-ctf-qualifier-2026",
      title: "Amrita Chennai CTF Qualifier: Red Team Basics",
      club_id: "11111111-1111-4111-8111-111111111103",
      club: clubMap.get("11111111-1111-4111-8111-111111111103"),
      category: "Competition",
      event_date: daysFromNow(2),
      registration_deadline: hoursFromNow(4),
      venue: "Cybersecurity Lab 204 · Block A",
      poster_url:
        "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1400&q=80",
      description:
        "A 6-hour Jeopardy-style Capture The Flag qualifier selecting the Chennai campus squad for the national InCTF collegiate finals.\n\nChallenge Tracks:\n• Web Exploitation & JWT Misconfigurations\n• Reverse Engineering (x86_64 ELF binaries)\n• PCAP Network Forensics\n• Cryptography & Side-Channel Puzzles\n\nBring your own laptop with a Linux VM or Kali container ready. Solo or duo entries permitted.",
      registration_url: "https://ctfd.amritachennai.edu/register",
      has_recap: false,
      recap_headline: null,
      recap_writeup: null,
      winners_list: [],
      during_photos: [],
      after_photos: [],
      recap_published_at: null,
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
      created_by: null,
      updated_by: null,
      created_at: daysFromNow(-5),
      updated_at: daysFromNow(-5),
    },
    {
      id: "22222222-2222-4222-8222-222222222203",
      slug: "fpga-edge-vision-workshop",
      title: "Hands-On FPGA & Edge Vision Systems Workshop",
      club_id: "11111111-1111-4111-8111-111111111102",
      club: clubMap.get("11111111-1111-4111-8111-111111111102"),
      category: "Workshop",
      event_date: daysFromNow(5),
      registration_deadline: daysFromNow(3),
      venue: "VLSI & Embedded Systems Studio · Block C",
      poster_url:
        "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=80",
      description:
        "A full-day hardware design clinic led by IEEE Chennai branch mentors and semiconductor engineers.\n\nWhat You Will Build:\n• Synthesize a quantized Sobel edge-detection pipeline in Verilog.\n• Flash and benchmark live camera frames on Xilinx Zynq development boards.\n• Measure power draw and frame latency compared to ARM CPU baselines.\n\nHardware kits are provided at one board per pair. Pre-installed Vivado instructions will be emailed upon registration.",
      registration_url: "https://ieee.amritachennai.edu/fpga-clinic",
      has_recap: false,
      recap_headline: null,
      recap_writeup: null,
      winners_list: [],
      during_photos: [],
      after_photos: [],
      recap_published_at: null,
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
      created_by: null,
      updated_by: null,
      created_at: daysFromNow(-3),
      updated_at: daysFromNow(-3),
    },
    {
      id: "22222222-2222-4222-8222-222222222204",
      slug: "distributed-consensus-systems-colloquium",
      title: "Designing Fault-Tolerant Distributed Ledgers at Scale",
      club_id: "11111111-1111-4111-8111-111111111101",
      club: clubMap.get("11111111-1111-4111-8111-111111111101"),
      category: "Tech Talk / Seminar",
      event_date: daysFromNow(8),
      registration_deadline: daysFromNow(6),
      venue: "Main Auditorium · Ground Floor",
      poster_url:
        "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80",
      description:
        "Distinguished Systems Colloquium examining Raft leader election under asymmetric network partitions, deterministic simulation testing, and storage engine compaction.\n\nGuest Speaker:\nSiddharth Krishnan, Principal Storage Architect (Chennai Systems Group).\n\nOpen to all undergraduate and postgraduate students. Includes a 30-minute live Q&A and systems reading group sign-up.",
      registration_url: "https://acm.amritachennai.edu/colloquium",
      has_recap: false,
      recap_headline: null,
      recap_writeup: null,
      winners_list: [],
      during_photos: [],
      after_photos: [],
      recap_published_at: null,
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
      created_by: null,
      updated_by: null,
      created_at: daysFromNow(-2),
      updated_at: daysFromNow(-2),
    },
    {
      id: "22222222-2222-4222-8222-222222222205",
      slug: "autonomous-micro-drone-flight-trials",
      title: "Autonomous Micro-Drone Indoor Obstacle Trials",
      club_id: "11111111-1111-4111-8111-111111111105",
      club: clubMap.get("11111111-1111-4111-8111-111111111105"),
      category: "Competition",
      event_date: daysFromNow(1),
      registration_deadline: hoursFromNow(-12),
      venue: "Indoor Multi-Purpose Arena · North Wing",
      poster_url:
        "https://images.unsplash.com/photo-1508614589041-895b88991e3e?auto=format&fit=crop&w=1400&q=80",
      description:
        "Vision-guided quadcopters navigate a 40-meter hoop and gate course with zero manual radio overrides.\n\nSpectator seating opens at 15:30 IST. Registered flight teams must complete battery safety inspection 45 minutes prior to heat 1.",
      registration_url: "https://aero.amritachennai.edu/trials",
      has_recap: false,
      recap_headline: null,
      recap_writeup: null,
      winners_list: [],
      during_photos: [],
      after_photos: [],
      recap_published_at: null,
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
      created_by: null,
      updated_by: null,
      created_at: daysFromNow(-7),
      updated_at: daysFromNow(-1),
    },
    {
      id: "22222222-2222-4222-8222-222222222206",
      slug: "margazhi-acoustic-evening-2026",
      title: "Margazhi Acoustic Evening & Indie Ensemble Night",
      club_id: "11111111-1111-4111-8111-111111111104",
      club: clubMap.get("11111111-1111-4111-8111-111111111104"),
      category: "Cultural",
      event_date: daysFromNow(-11),
      registration_deadline: daysFromNow(-14),
      venue: "Open Air Amphitheatre · Central Courtyard",
      poster_url:
        "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1400&q=80",
      description:
        "An unplugged dusk-to-night showcase blending Carnatic violin fusion, Tamil indie originals, and acoustic percussion beneath the courtyard banyan lights.\n\nLineup features 9 student ensembles and an open-mic finale.",
      registration_url: "https://kalaasangam.amritachennai.edu/margazhi",
      has_recap: true,
      recap_headline:
        "Nine Campus Ensembles Pack the Courtyard Amphitheatre for Acoustic Finale",
      recap_writeup:
        "Over 650 students and faculty members filled the stone steps of the Central Courtyard as Kalaasangam opened its winter acoustic series. Without heavy stage rigging or backing tracks, every ensemble performed strictly live on mic.\n\nHighlights included a 14-minute raga-jazz improvisation by Third-Year Collective and a bilingual acoustic set from freshman band Nila Echoes that drew two encores.",
      winners_list: [
        {
          position: "Audience Choice Ensemble",
          name: "Third-Year Collective",
          detail: "Violin, Mridangam & Fretless Bass",
        },
        {
          position: "Best Original Composition",
          name: "Nila Echoes",
          detail: '"Vengal Rain" (Acoustic Duo)',
        },
      ],
      during_photos: [
        "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1400&q=80",
      ],
      after_photos: [
        "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1400&q=80",
      ],
      recap_published_at: daysFromNow(-9),
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
      created_by: null,
      updated_by: null,
      created_at: daysFromNow(-18),
      updated_at: daysFromNow(-9),
    },
    {
      id: "22222222-2222-4222-8222-222222222207",
      slug: "inter-dept-badminton-super-cup",
      title: "Inter-Departmental Floodlit Badminton Super Cup",
      club_id: "11111111-1111-4111-8111-111111111106",
      club: clubMap.get("11111111-1111-4111-8111-111111111106"),
      category: "Sports",
      event_date: daysFromNow(-7),
      registration_deadline: daysFromNow(-10),
      venue: "Amrita Indoor Courts · Sports Complex",
      poster_url:
        "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1400&q=80",
      description:
        "Knockout singles and mixed doubles championship across CSE, ECE, AI, Mechanical, and Cybersecurity departments.\n\nBWF 21-point rally scoring rules apply across all quarterfinal, semifinal, and championship ties.",
      registration_url: "https://sports.amritachennai.edu/badminton",
      has_recap: false,
      recap_headline: null,
      recap_writeup: null,
      winners_list: [],
      during_photos: [],
      after_photos: [],
      recap_published_at: null,
      is_deleted: false,
      deleted_at: null,
      deleted_by: null,
      created_by: null,
      updated_by: null,
      created_at: daysFromNow(-15),
      updated_at: daysFromNow(-7),
    },
  ];
}

