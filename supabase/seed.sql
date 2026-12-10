-- ============================================================================
-- Seed Data: Amrita Vishwa Vidyapeetham (Chennai Campus)
-- Master Clubs + Realistic Demo Events (Upcoming & Completed Threads)
-- ============================================================================

INSERT INTO public.clubs (id, name, slug, short_code, description, accent_color)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'ACM Student Chapter',
    'acm-amrita-chennai',
    'ACM',
    'Flagship computing society driving competitive programming, systems research, and campus hackathons at Vengal.',
    '#9E1B32'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'IEEE Student Branch',
    'ieee-chennai',
    'IEEE',
    'Hardware prototyping, robotics, embedded systems, and technical symposia across engineering disciplines.',
    '#0F766E'
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Amrita CyberNation',
    'cybernation',
    'CYBER',
    'Offensive security, CTF challenges, digital forensics, and secure infrastructure workshops.',
    '#B45309'
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'Kalaasangam Cultural Collective',
    'kalaasangam',
    'KALA',
    'Music, theatre, classical & contemporary dance, and annual campus cultural showcases.',
    '#9E1B32'
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'Amrita Aero & Robotics Guild',
    'aero-robotics',
    'AERO',
    'Autonomous drones, rover fabrication, and aeromodelling engineering sprints.',
    '#1D4ED8'
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'Campus Athletics & Sports Council',
    'athletics-council',
    'SPORTS',
    'Inter-departmental tournaments, track meets, badminton, basketball, and fitness leagues.',
    '#15803D'
  )
ON CONFLICT (slug) DO NOTHING;

-- Note: Relative dates keep the demo feed fresh whenever you run seed.sql!
INSERT INTO public.events (
  id,
  slug,
  title,
  club_id,
  category,
  event_date,
  registration_deadline,
  venue,
  poster_url,
  description,
  registration_url,
  has_recap,
  recap_headline,
  recap_writeup,
  winners_list,
  during_photos,
  after_photos,
  recap_published_at,
  is_deleted
)
VALUES
  -- 1. Fresh Recap (Published 6 hours ago -> rises to top of Live Feed!)
  (
    '22222222-2222-4222-8222-222222222201',
    'tantrotsav-winter-hackathon-2026',
    'Tantrotsav 24-Hour Civic AI Hackathon',
    '11111111-1111-4111-8111-111111111101',
    'Hackathon',
    now() - INTERVAL '4 days',
    now() - INTERVAL '6 days',
    'Academic Block B · 3rd Floor Innovation Lab',
    'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1400&q=80',
    E'Twenty-four hours of uninterrupted systems building focused on sustainable transit, smart campus energy telemetry, and accessible Tamil-English civic interfaces.\n\nRules & Format:\n• Teams of 2 to 4 students across any B.Tech or M.Tech cohort.\n• All repositories must be initialized after the opening keynote.\n• Mid-night mentoring checkpoints with alumni engineers from Chennai and Bengaluru.\n• Final 5-minute live hardware/software demos before the jury panel.',
    'https://forms.office.com/r/amrita-tantrotsav-hack',
    true,
    'Team KaveriGrid Claims Top Prize with Offline Campus Microgrid Predictor',
    E'Forty-two teams checked into Block B at 09:00 AM on Friday, turning the third-floor wing into a nonstop prototyping floor for 24 hours straight. Rather than pitch decks, the jury demanded live deployments tested against real campus shuttle and hostel load datasets.\n\nAt the 03:00 AM architecture review, 14 teams pivoted away from cloud-heavy wrappers toward edge inference models running directly on Raspberry Pi nodes. The winning build, KaveriGrid, demonstrated a sub-second load-shedding alert dashboard built in Rust and Next.js.\n\nIndustry mentors from Zoho and Freshworks stayed through Saturday morning to audit codebases and issue three fast-track summer internship interviews on the spot.',
    '[
      {"position": "1st Place · Rs. 25,000", "name": "Team KaveriGrid", "detail": "Ananya R., Karthik S., Pranav V. (CSE III)"},
      {"position": "2nd Place · Rs. 15,000", "name": "Team VengalPulse", "detail": "Divya M., Rohith K. (ECE & AI II)"},
      {"position": "Best Hardware Integration", "name": "NodeZero", "detail": "Harish B., Sneha L. (EEE III)"}
    ]'::jsonb,
    ARRAY[
      'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1400&q=80'
    ],
    ARRAY[
      'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80'
    ],
    now() - INTERVAL '6 hours',
    false
  ),

  -- 2. Upcoming — CLOSING TONIGHT (deadline within next 6 hours)
  (
    '22222222-2222-4222-8222-222222222202',
    'chennai-ctf-qualifier-2026',
    'Amrita Chennai CTF Qualifier: Red Team Basics',
    '11111111-1111-4111-8111-111111111103',
    'Competition',
    now() + INTERVAL '2 days',
    now() + INTERVAL '4 hours',
    'Cybersecurity Lab 204 · Block A',
    'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1400&q=80',
    E'A 6-hour Jeopardy-style Capture The Flag qualifier selecting the Chennai campus squad for the national InCTF collegiate finals.\n\nChallenge Tracks:\n• Web Exploitation & JWT Misconfigurations\n• Reverse Engineering (x86_64 ELF binaries)\n• PCAP Network Forensics\n• Cryptography & Side-Channel Puzzles\n\nBring your own laptop with a Linux VM or Kali container ready. Solo or duo entries permitted.',
    'https://ctfd.amritachennai.edu/register',
    false,
    null,
    null,
    '[]'::jsonb,
    '{}'::text[],
    '{}'::text[],
    null,
    false
  ),

  -- 3. Upcoming — OPEN
  (
    '22222222-2222-4222-8222-222222222203',
    'fpga-edge-vision-workshop',
    'Hands-On FPGA & Edge Vision Systems Workshop',
    '11111111-1111-4111-8111-111111111102',
    'Workshop',
    now() + INTERVAL '5 days',
    now() + INTERVAL '3 days',
    'VLSI & Embedded Systems Studio · Block C',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=80',
    E'A full-day hardware design clinic led by IEEE Chennai branch mentors and semiconductor engineers.\n\nWhat You Will Build:\n• Synthesize a quantized Sobel edge-detection pipeline in Verilog.\n• Flash and benchmark live camera frames on Xilinx Zynq development boards.\n• Measure power draw and frame latency compared to ARM CPU baselines.\n\nHardware kits are provided at one board per pair. Pre-installed Vivado instructions will be emailed upon registration.',
    'https://ieee.amritachennai.edu/fpga-clinic',
    false,
    null,
    null,
    '[]'::jsonb,
    '{}'::text[],
    '{}'::text[],
    null,
    false
  ),

  -- 4. Upcoming — OPEN (Tech Talk / Seminar)
  (
    '22222222-2222-4222-8222-222222222204',
    'distributed-consensus-systems-colloquium',
    'Designing Fault-Tolerant Distributed Ledgers at Scale',
    '11111111-1111-4111-8111-111111111101',
    'Tech Talk / Seminar',
    now() + INTERVAL '8 days',
    now() + INTERVAL '6 days',
    'Main Auditorium · Ground Floor',
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80',
    E'Distinguished Systems Colloquium examining Raft leader election under asymmetric network partitions, deterministic simulation testing, and storage engine compaction.\n\nGuest Speaker:\nSiddharth Krishnan, Principal Storage Architect (Chennai Systems Group).\n\nOpen to all undergraduate and postgraduate students. Includes a 30-minute live Q&A and systems reading group sign-up.',
    'https://acm.amritachennai.edu/colloquium',
    false,
    null,
    null,
    '[]'::jsonb,
    '{}'::text[],
    '{}'::text[],
    null,
    false
  ),

  -- 5. Upcoming — REGISTRATIONS CLOSED (deadline passed, event tomorrow)
  (
    '22222222-2222-4222-8222-222222222205',
    'autonomous-micro-drone-flight-trials',
    'Autonomous Micro-Drone Indoor Obstacle Trials',
    '11111111-1111-4111-8111-111111111105',
    'Competition',
    now() + INTERVAL '1 day',
    now() - INTERVAL '12 hours',
    'Indoor Multi-Purpose Arena · North Wing',
    'https://images.unsplash.com/photo-1508614589041-895b88991e3e?auto=format&fit=crop&w=1400&q=80',
    E'Vision-guided quadcopters navigate a 40-meter hoop and gate course with zero manual radio overrides.\n\nSpectator seating opens at 15:30 IST. Registered flight teams must complete battery safety inspection 45 minutes prior to heat 1.',
    'https://aero.amritachennai.edu/trials',
    false,
    null,
    null,
    '[]'::jsonb,
    '{}'::text[],
    '{}'::text[],
    null,
    false
  ),

  -- 6. Completed Recap Card (Older Cultural Fest Recap)
  (
    '22222222-2222-4222-8222-222222222206',
    'margazhi-acoustic-evening-2026',
    'Margazhi Acoustic Evening & Indie Ensemble Night',
    '11111111-1111-4111-8111-111111111104',
    'Cultural',
    now() - INTERVAL '11 days',
    now() - INTERVAL '14 days',
    'Open Air Amphitheatre · Central Courtyard',
    'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1400&q=80',
    E'An unplugged dusk-to-night showcase blending Carnatic violin fusion, Tamil indie originals, and acoustic percussion beneath the courtyard banyan lights.\n\nLineup features 9 student ensembles and an open-mic finale.',
    'https://kalaasangam.amritachennai.edu/margazhi',
    true,
    'Nine Campus Ensembles Pack the Courtyard Amphitheatre for Acoustic Finale',
    E'Over 650 students and faculty members filled the stone steps of the Central Courtyard as Kalaasangam opened its winter acoustic series. Without heavy stage rigging or backing tracks, every ensemble performed strictly live on mic.\n\nHighlights included a 14-minute raga-jazz improvisation by Third-Year Collective and a bilingual acoustic set from freshman band Nila Echoes that drew two encores.',
    '[
      {"position": "Audience Choice Ensemble", "name": "Third-Year Collective", "detail": "Violin, Mridangam & Fretless Bass"},
      {"position": "Best Original Composition", "name": "Nila Echoes", "detail": "\"Vengal Rain\" (Acoustic Duo)"}
    ]'::jsonb,
    ARRAY[
      'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1400&q=80'
    ],
    ARRAY[
      'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1400&q=80'
    ],
    now() - INTERVAL '9 days',
    false
  ),

  -- 7. Completed Event WITHOUT Recap yet (shows COMPLETED badge on Explore)
  (
    '22222222-2222-4222-8222-222222222207',
    'inter-dept-badminton-super-cup',
    'Inter-Departmental Floodlit Badminton Super Cup',
    '11111111-1111-4111-8111-111111111106',
    'Sports',
    now() - INTERVAL '7 days',
    now() - INTERVAL '10 days',
    'Amrita Indoor Courts · Sports Complex',
    'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1400&q=80',
    E'Knockout singles and mixed doubles championship across CSE, ECE, AI, Mechanical, and Cybersecurity departments.\n\nBWF 21-point rally scoring rules apply across all quarterfinal, semifinal, and championship ties.',
    'https://sports.amritachennai.edu/badminton',
    false,
    null,
    null,
    '[]'::jsonb,
    '{}'::text[],
    '{}'::text[],
    null,
    false
  )
ON CONFLICT (slug) DO NOTHING;
