/**
 * Structured Portfolio Knowledge Base for Moses AI Assistant
 * Authoritative Source: index.html
 * 
 * IMPORTANT ACCURACY CONSTRAINTS:
 * - Do not invent facts.
 * - Preserve "in progress", "planned", and "completed" statuses.
 * - Forage programs are virtual job simulations, not full-time employment.
 * - Academic projects and design thinking cases are distinct from enterprise deployments.
 */

const portfolioData = {
  identity: {
    name: "Moses Otieno Omondi",
    assistantName: "Moses AI Assistant",
    headline: "BI Developer | Analytics Engineering",
    location: "Nairobi, Kenya",
    availability: "Available for Remote Engagements & Global Consulting Roles",
    tagline: "Building analytics systems that help organizations stop guessing and start deciding with confidence.",
    philosophy: "The most valuable data is that which translates into strategic intelligence. Systems thinking is at the core of Moses's work — understanding the system holistically and the feedback loops within it to make execution deliberate and high-impact."
  },

  contact: {
    email: "mosesomondi.om@gmail.com",
    linkedin: "https://linkedin.com/in/mosesomondi-om",
    github: "https://github.com/mosesomondi",
    resume: "moses_resume_final.pdf"
  },

  education: [
    {
      degree: "Bachelor of Arts Management",
      concentration: "Logistics & Operations",
      institution: "Southern New Hampshire University (SNHU)",
      accreditation: "US-accredited degree",
      curriculumModel: "Competency-Based Education (CBE) - Project mastery evaluations (no GPA metric)",
      location: "Manchester, NH, USA (completed via Kepler, Kigali, Rwanda)",
      period: "2020 — 2023",
      highlights: [
        "Curriculum Model: Competency-Based Education (CBE) evaluated through project-based mastery rather than cumulative GPA or letter grades",
        "Core Coursework: Operations Optimization, Supply Chain Logistics, Strategic Management, Stakeholder Analysis, HRM, and Project Management",
        "Member of SNHU Student Leadership (Student Engagement Council)",
        "Coursework informed systems-thinking approach and operations optimization to assess business needs and architect executive BI dashboards, relational models, and scalable pipelines"
      ]
    }
  ],

  skills: {
    businessIntelligence: {
      title: "Business Intelligence & Visualization",
      status: "Core Competency",
      tools: ["Power BI", "DAX", "Power Query", "Power BI Service", "Row-Level Security (RLS)", "Advanced Excel / VBA", "Tableau", "Dashboard Design", "KoboToolbox API"],
      description: "End-to-end BI development including data modeling, advanced DAX measures (RANKX, Time Intelligence, dynamic KPI scoring), Power BI Service deployment, RLS, and executive dashboards."
    },
    dataEngineering: {
      title: "Analytics Engineering & Data Pipelines",
      status: "Core Competency / Active Specialization",
      tools: ["SQL", "MySQL", "RDBMS", "Python (Pandas)", "ETL Pipelines", "Data Cleaning & Validation"],
      inProgressTools: ["Apache Airflow"],
      plannedTools: ["Microsoft Fabric", "OneLake"],
      description: "Designing SQL schemas, ETL pipelines, data cleaning workflows, and statistical analysis for structured and semi-structured datasets."
    },
    statisticsAndAnalytics: {
      title: "Statistics & Quantitative Analysis",
      status: "Core Competency",
      tools: ["SPSS", "Statistical Analysis", "Hypothesis Testing", "A/B Testing", "Regression Analysis", "Applied Research Design"],
      description: "Descriptive and inferential statistics, regression modeling, and turning datasets into defensible organizational insights."
    },
    appliedAI: {
      title: "Applied AI Specialist",
      status: "Core Competency",
      tools: ["Gemini", "Claude", "NotebookLM", "ChatGPT", "Agentic Workflows", "Prompt Engineering", "Vibe Coding"],
      description: "Orchestrating frontier AI models and agentic tools to design and deploy intelligent analytics systems and automated workflows."
    },
    cloudAndMicrosoft: {
      title: "Cloud & Microsoft Ecosystem",
      status: "Active Specialization",
      tools: ["Power BI Service", "Power Automate", "Azure AI"],
      plannedOrInProgress: ["Microsoft Fabric", "OneLake"],
      description: "Power BI Service administration, dataset scheduling, Azure AI exploration, and Microsoft Fabric architecture."
    }
  },

  certifications: [
    {
      name: "IBM Data Engineering Professional Certificate",
      provider: "IBM / Coursera",
      status: "In Progress"
    },
    {
      name: "PL-300: Microsoft Power BI Data Analyst",
      provider: "Microsoft",
      status: "In Progress"
    },
    {
      name: "DP-700: Microsoft Fabric Data Engineer",
      provider: "Microsoft",
      status: "Planned"
    },
    {
      name: "PwC Switzerland — Power BI Simulation",
      provider: "PwC Switzerland / Forage",
      status: "Completed (Verified Certificate)",
      type: "Virtual Experience Job Simulation"
    },
    {
      name: "Deloitte Australia — Data Analytics & Forensic Technology",
      provider: "Deloitte Australia / Forage",
      status: "Completed (Verified Certificate)",
      type: "Virtual Experience Job Simulation"
    },
    {
      name: "Accenture NA — Data Analytics & Visualisation",
      provider: "Accenture North America / Forage",
      status: "Completed (Verified Certificate)",
      type: "Virtual Experience Job Simulation"
    }
  ],

  workExperience: [
    {
      role: "Business Intelligence Consultant | Power BI Developer",
      organization: "Ashesi University · The Education Collaborative",
      location: "Berekuso, Ghana (Remote)",
      period: "Jul 2025 — Present",
      type: "Consulting Engagement",
      highlights: [
        "Delivered live Institutional Ranking System on Power BI Service integrating KoboToolbox REST API",
        "Built the KoboToolbox survey instrument with calculated weighted scoring (admin-only), dynamic skip logic, and input validation",
        "Engineered an automated ETL pipeline in Power Query, ingesting REST API data into an optimized flat-schema model",
        "Built advanced DAX measures (RANKX, time intelligence, dynamic KPI scoring)",
        "Collaborated directly with university director, research lead, and senior academic stakeholders"
      ]
    },
    {
      role: "Data & Research Analyst | Secretariat Intern EA Hub",
      organization: "The Education Collaborative",
      location: "Kigali, Rwanda (On-site)",
      period: "Dec 2024 — May 2025",
      type: "Professional Role",
      highlights: [
        "Organized, validated, and ingested multi-country datasets into an Excel-based RDBMS establishing a single source of truth",
        "Built interactive Excel dashboard connected to the relational model, providing real-time visibility into funding and milestones",
        "Automated weekly data consolidation pipelines, reducing reporting turnaround time by ~80%",
        "Managed secretariat operations, compiling reports, recording meeting minutes, and coordinating travel logistics for institutional visits",
        "Collaborated with regional director and faculty to assess student learning outcomes, co-authoring research (published on ResearchGate)"
      ]
    },
    {
      role: "Teaching Assistant — ITEME Refugee Programme",
      organization: "Kepler College",
      location: "Nyabiheke Refugee Camp, Rwanda (On-site)",
      period: "May 2024 — Oct 2024",
      type: "Professional Role",
      highlights: [
        "Delivered structured course facilitation to ~38 refugee students using the ITEME curriculum",
        "Tracked student performance data and implemented targeted support interventions",
        "Guided ~50 students through multi-institution university application processes"
      ]
    },
    {
      role: "Research Consultant — Spaulding Rehabilitation Network / GEM",
      organization: "Southern New Hampshire University",
      location: "United States (Remote Internship)",
      period: "Jan 2023 — Mar 2023",
      type: "Internship / Consulting Project",
      highlights: [
        "Evaluated specialized rehabilitation reimbursement policies across key regional and national payer systems",
        "Analyzed Medicare Advantage (MA) prior-authorization denial patterns and the $14.8K vs. $8.9K IRF-to-SNF cost disparity impacting inpatient admissions",
        "Translated complex healthcare pricing and insurance policy data into clear analytical models for executive decision-makers",
        "Formulated actionable access-expansion proposals adopted into the final consulting advisory report (published on SSRN)"
      ]
    }
  ],

  projects: [
    {
      id: "ashesi",
      name: "Ashesi University Benchmarking System",
      category: "Business Intelligence & Consulting",
      filterTag: "bi",
      stack: ["Power BI", "Automated ETL Pipeline", "KoboToolbox REST API", "Flat-Schema Modeling", "Advanced DAX", "Power Query", "Power BI Service", "RANKX"],
      problem: "Ashesi University (The Education Collaborative) needed a standardized framework to benchmark member institutions across Africa. By default in the network, institutions emailed static, disconnected spreadsheets back and forth to be compiled for reporting. Reconciling those submissions took weeks of manual work, calculations were susceptible to human error, and leadership lacked a unified, reliable way to compare institutional performance across their major pillars: Resources, Career Services, and Learning Outcomes.",
      solution: "I built the KoboToolbox survey instrument with calculated weighted scoring (admin-only), dynamic skip logic, and input validation, then connected it directly to Power BI through its REST API for scheduled refreshes with zero manual exports. I cleaned and modeled the data into an optimized flat schema in Power Query, built custom DAX measures for normalized pillar scoring and institutional rankings (RANKX), and deployed the live system to Power BI Service with Row-Level Security (RLS).",
      impact: ["100% API automation with zero manual exports", "Live comparative visibility for university directors and academic leadership"]
    },
    {
      id: "tec",
      name: "EA Hub Performance Dashboard",
      category: "Data Analytics & Institutional Research",
      filterTag: "bi",
      stack: ["MySQL", "Advanced Excel", "RDBMS", "SPSS"],
      problem: "The Education Collaborative's East Africa Hub was tracking regional initiatives, project funding, and partner institutions across multiple countries using disconnected spreadsheets. Every week, our 3-person secretariat spent hours manually copying and reconciling numbers from different files. This caused delays and meant regional leadership didn't have a reliable, single source of truth on how projects and partner institutions were actually performing.",
      solution: "Organized and migrated multi-country partner and project records into a central MySQL relational database, built an interactive Excel dashboard with dynamic lookups for executive review, automated weekly data consolidation, and conducted SPSS statistical analysis on student competency metrics for published research.",
      impact: ["Cut weekly reporting turnaround time by ~80%", "Consolidated multi-country records into a structured MySQL database and interactive Excel dashboard", "Directly supported published research on student learning competencies via SPSS"]
    },
    {
      id: "mira",
      name: "MIRA Intelligence (DPOE) — Multilayered Grounded AI Engine",
      category: "AI Systems Architecture · Conversational Engineering",
      filterTag: "dev",
      status: "Production Grounded Engine & Peer-Review Preprint",
      url: "http://localhost:3001/admin/",
      github: "https://github.com/moses-om/portfolio-dev",
      stack: ["First-Principles Architecture", "Node.js / Express", "Multilayer Retrieval Pipeline", "In-Memory Tiered Caching", "Dynamic DOM Grounding", "HITL Governance Console", "Gemini 3.x Fallback Cascade", "Zero-Latency Authority Bouncer", "Zero-Cost Production AI"],
      problem: "Deploying conversational AI in production usually forces a frustrating compromise: commercial cloud LLMs rack up monthly API bills, introduce noticeable latency for basic queries, and still risk hallucinating when asked about personal background or specific project details. Instead of stringing together standard off-the-shelf RAG tools, I designed MIRA from first principles to solve this directly: an assistant that answers questions about my work with strict factual accuracy, sub-10ms response times, and zero recurring cloud costs ($0.00).",
      solution: "Structured MIRA around 4 core architectural tiers executed through an 8-stage routing pipeline that prioritizes deterministic local sources before ever making an external API call: combining tiered in-memory caching (269 variants resolved locally in 4.5ms–9.8ms), live DOM ground-truth extraction from active runtime webpage context, zero-latency server-side security guardrails, a custom Human-in-the-Loop review console, and a resilient 4-tier Gemini fallback cascade (3.7-flash → 3.5-flash-lite → 3.5-flash → 3.8-flash).",
      impact: [
        "Resolved 95.92% of benchmark queries locally from memory, keeping monthly production LLM expenses at exactly $0.00.",
        "Slashed median turnaround from 4,551ms (cloud LLM) to 9ms via local deterministic cache hits (305× speedup).",
        "Intercepted 150 out of 152 prompt injection vectors via server-side deterministic guardrails before reaching cloud APIs.",
        "Screened and cataloged 521 staged candidate queries with 379 administrative review decisions logged in production."
      ]
    },
    {
      id: "kepler",
      name: "Research Analytics — Design Thinking Digital Portfolio",
      category: "Development & Design Thinking",
      filterTag: "dev",
      stack: ["Design Thinking", "Academic Research", "User-Centred Design", "Social Impact"],
      problem: "During full academic days at Kepler College, many students faced severe lunchtime constraints: with no on-campus dining service, students either faced long walks home under intense heat or went without meals entirely due to financial hardship. This hunger directly hurt afternoon lecture attendance, alertness, and academic performance across the student body.",
      solution: "Conducted structured qualitative interviews and focus groups with over 30 students to map meal routines, spending constraints, and nutritional challenges. Formulated an institutional 40/60 co-funding model (40% student contribution, 60% institutional subsidy), and synthesized findings into an interactive public digital portfolio to advocate for campus meal infrastructure.",
      impact: [
        "Formulated a viable 40/60 student-institution co-funding model to make daily nutritious meals affordable on campus.",
        "Synthesized qualitative student empathy interviews into a structured institutional proposal for university leadership.",
        "Served as the foundational fieldwork for subsequent published higher education research on student competency and welfare."
      ]
    },
    {
      id: "chatporter",
      name: "ChatPorter — Conversation Extraction & Research Support Tool",
      category: "Development · Data Extraction & Research Tooling",
      filterTag: "dev",
      status: "Live Web App on Render",
      url: "https://chatporter.onrender.com",
      github: "https://github.com/moses-om/chatporter",
      stack: ["JavaScript (ES6+)", "Node.js", "TurboStream Deserialization", "In-Memory Stream Parsing", "Client-Side Blob Exports"],
      problem: "While developing the MIRA research project, I needed a more reliable way to organize ChatGPT conversation logs and preserve architecture iterations. ChatPorter was created to extract conversations from shared links and make them easier to archive and review.",
      solution: "Built a Node.js endpoint that fetches and parses a supplied shared conversation link in server memory, then returns the conversation for browser-side exports. The application has no database or disk-persistence layer; hosting-provider log retention has not been verified.",
      impact: [
        "Supports the MIRA research workflow by helping organize conversation logs and architecture iterations.",
        "Extracts conversation content from shared links for Markdown, JSON, and plain-text exports.",
        "Preserves structured conversation content for review and technical documentation.",
        "Keeps export-file generation in the browser after the hosted extraction endpoint returns the parsed conversation."
      ]
    },
    {
      id: "pwc",
      name: "PwC Switzerland — Power BI Simulation",
      category: "Job Simulation",
      filterTag: "sim",
      status: "Completed (Verified Certificate)",
      stack: ["Power BI", "DAX", "Data Modelling", "Executive Storytelling"],
      problem: "In this simulation with PwC Switzerland, a corporate telecom client had extensive HR and customer records spread across disparate spreadsheets, but lacked a coherent way to interpret them. Executive leadership needed clear visibility into workforce turnover, gender diversity across management tiers, and customer churn drivers without getting bogged down in raw tabular rows.",
      solution: "Cleaned and structured raw HR and telecom telemetry records into a star schema in Power Query, formulated dynamic DAX measures calculating gender diversity, promotion velocity, and customer churn risk, and designed an intuitive Power BI dashboard with executive drill-throughs.",
      impact: [
        "Modeled dynamic DAX measures calculating gender distribution across management tiers, promotion velocity, and customer churn risk.",
        "Synthesized complex workforce and telecom retention data into an executive-facing briefing outlining concrete operational levers.",
        "Earned verified completion certification from PwC Switzerland via Forage."
      ],
      description: "Engineered an executive Power BI suite for a PwC telecom client simulation, creating custom DAX measures and dimensional star-schema models to translate raw HR turnover and customer churn data into actionable executive insights."
    },
    {
      id: "deloitte",
      name: "Deloitte Australia — Data Analytics",
      category: "Job Simulation",
      filterTag: "sim",
      status: "Completed (Verified Certificate)",
      stack: ["Tableau", "Excel", "Data Cleaning", "Forensic Analytics"],
      problem: "In this simulation with Deloitte Australia, a corporate manufacturing client required urgent analysis across factory equipment telemetry and employee compensation records. Leadership needed to isolate dangerous equipment anomalies to prevent operational downtime and evaluate gender pay equity across job grades ahead of an upcoming governance review.",
      solution: "Cleaned and standardized machine sensor logs and payroll records in Excel, constructed interactive Tableau scatter plots to flag telemetry outliers and potential machinery failures, and formulated regression models to evaluate salary parity across job grades.",
      impact: [
        "Isolated high-risk machine telemetry anomalies using interactive Tableau scatter plots to flag potential equipment failures.",
        "Modeled payroll parity across department levels and job bands to establish concrete pay equity benchmarks.",
        "Earned verified completion certification from Deloitte Australia via Forage."
      ],
      description: "Cleaned factory sensor logs and compensation records in Excel, building interactive Tableau dashboards and regression models to uncover machinery safety outliers and evaluate gender pay parity for Deloitte Australia."
    },
    {
      id: "accenture",
      name: "Accenture NA — Data Analytics & Visualisation",
      category: "Job Simulation",
      filterTag: "sim",
      status: "Completed (Verified Certificate)",
      stack: ["Excel", "PowerPoint", "Data Cleaning", "Insight Communication"],
      problem: "In this simulation with Accenture North America, a fast-growing social media client was publishing content across dozens of categories but lacked clarity on which topics actually drove audience retention and engagement. Their operational data was fragmented across 7 unlinked CSV tables filled with missing values, duplicate entries, and inconsistent category names.",
      solution: "Cleaned and merged 7 raw CSV tables into a unified relational model in Excel, formulated composite engagement metrics (reactions, comments, shares) to rank content verticals, and synthesized strategic editorial recommendations into an executive slide deck.",
      impact: [
        "Merged and normalized 7 messy CSV datasets into a structured, analysis-ready relational model.",
        "Identified the top 5 content categories driving the vast majority of total user engagement to guide editorial strategy.",
        "Earned verified completion certification from Accenture North America via Forage."
      ],
      description: "Cleaned and merged 7 fragmented CSV datasets in Excel to model audience reactions, comments, and shares for an Accenture social media client, synthesizing top-performing content categories into an executive strategy deck."
    },
    {
      id: "ba",
      name: "British Airways — Data Science",
      category: "Job Simulation",
      filterTag: "sim",
      status: "In Progress",
      stack: ["Python", "BeautifulSoup", "NLP", "scikit-learn", "Pandas"],
      problem: "In this simulation with British Airways, the airline faced two critical customer intelligence challenges: extracting clear themes from thousands of unstructured customer reviews, and predicting which website visitors would actually complete a flight purchase based on booking behavior and route characteristics.",
      solution: "Built a Python web scraping pipeline using BeautifulSoup to collect passenger reviews from Skytrax, applied NLP sentiment analysis to quantify customer satisfaction drivers, and trained a scikit-learn classifier with cross-validation on booking telemetry to predict purchase conversions.",
      impact: [
        "Automated end-to-end web scraping and text preprocessing for thousands of customer feedback reviews.",
        "Uncovered core drivers of positive and negative passenger sentiment across key flight service categories.",
        "Engineered predictive machine learning features identifying customer purchase propensity based on route length, lead time, and booking origin."
      ],
      description: "Built a Python data science pipeline for British Airways, scraping and analyzing passenger reviews using NLP sentiment scoring and training a scikit-learn classifier to predict customer flight booking conversions."
    },
    {
      id: "tata",
      name: "Tata iQ — Data Visualisation",
      category: "Job Simulation",
      filterTag: "sim",
      status: "In Progress",
      stack: ["Power BI", "SQL", "Requirements Framing", "Retail Analytics"],
      problem: "In this simulation with Tata iQ, a global retail enterprise needed executive clarity on multinational sales performance, product profitability, and seasonal demand fluctuations. The primary challenge was cutting through overwhelming transactional tables to deliver insights tailored specifically to the strategic questions of senior leaders (CEO and CMO).",
      solution: "Framed core business questions for executive personas, cleaned and aggregated transactional invoice datasets using SQL, and built interactive Power BI storyboards highlighting unit economics, regional performance, and top-customer revenue contributions.",
      impact: [
        "Structured executive data requirements around operational retail decisions for C-suite stakeholders.",
        "Delivered interactive Power BI visual storyboards analyzing sales velocity, unit economics, and regional performance.",
        "Identified seasonal sales peaks and key geographic revenue drivers to inform inventory and marketing planning."
      ],
      description: "Framed strategic business questions for Tata iQ's retail leadership, querying transactional data in SQL and designing interactive Power BI storyboards to reveal international sales concentration and product profitability."
    }
  ],

  research: [
    {
      id: "dpoe-paper",
      title: "Evaluating a First-Principles, Multi-Layer Retrieval and Human-Validated Architecture for Cost-Efficient, Grounded Conversational AI",
      year: "2026",
      type: "Upcoming Paper · AI Systems & Architecture",
      status: "Under Compilation",
      summary: "Presents MIRA Intelligence (Decoupled Portfolio Orchestration Engine — DPOE) — a zero-cost, 4-tier conversational AI architecture ($0.00 budget). Production evaluations show a 50% reduction in generative API calls, 15× faster latency (303 ms vs 4,551 ms), and a 98.69% pass rate under security stress testing."
    },
    {
      id: "kepler-paper",
      title: "Relationship Analysis of Professional Competencies & Student Learning Outcomes — Kepler College",
      year: "2025",
      type: "Case Study · Higher Education Research",
      status: "Published on ResearchGate",
      url: "https://www.researchgate.net/publication/400579227_Relationship_Analysis_of_Professional_Competencies_Student_Learning_Outcomes_-A_Case_Study_of_Kepler_College",
      summary: "Quantitative analysis of 587 student records showing a moderate positive correlation between professional competencies (attendance, submission timeliness, task management) and student learning outcomes."
    },
    {
      id: "agl-case",
      title: "Impacts of Intermodal Transportation Optimization on Logistics Performance & Commodity Cost Effectiveness — Africa Global Logistics",
      year: "2023",
      type: "Case Study · Logistics Optimization",
      status: "Published on SSRN",
      url: "https://papers.ssrn.com/abstract=7185141",
      summary: "Evaluated road-sea intermodal transit performance for landlocked Rwanda, demonstrating cost reductions and supply chain transit improvements."
    },
    {
      id: "spaulding-reimbursement",
      title: "Executive Summary of Reimbursement Strategies — Spaulding Rehabilitation Network",
      year: "2023",
      type: "Case Study · Healthcare Strategy",
      status: "Published on SSRN",
      url: "https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7185338",
      summary: "Analyzed healthcare reimbursement models to improve patient access to specialized rehabilitation care."
    },
    {
      id: "competency-education",
      title: "Secondary Schools Should Adopt Competency-Based Education (CBE)",
      year: "2020",
      type: "Article · Education Policy",
      status: "Published",
      url: "https://newwritersemerge.wordpress.com/2020/02/12/secondary-schools-should-adopt-competency-based-education-by-moses-otieno-omondi/",
      summary: "Argued for replacing exam-driven traditional secondary education with competency-based skill development."
    },
    {
      id: "mayhem-market",
      title: "Mayhem at the Market",
      year: "2021",
      type: "Article · Political Analysis",
      status: "Published",
      summary: "Political analysis exploring civic accountability, market unrest, and economic forces during moments of crisis."
    }
  ],

  portfolioNavigation: [
    { section: "#about", title: "About Me", description: "Moses's background, business management degree, avatar, and career summary." },
    { section: "#skills", title: "Core Competencies", description: "The Toolstack covering BI, Data Engineering, Statistics, AI, and Microsoft Ecosystem." },
    { section: "#projects", title: "Featured Work", description: "Selected projects including Power BI, KoboToolbox API, Excel RDBMS, and job simulations." },
    { section: "#experience", title: "Experience & Education", description: "Career timeline from Ashesi University to Kepler College and SNHU degree." },
    { section: "#research", title: "Research & Writing", description: "Published papers and case studies on ResearchGate, SSRN, and academic journals." },
    { section: "#contact", title: "Get In Touch", description: "Formspree contact form, direct email, LinkedIn, and resume download link." }
  ]
};

module.exports = portfolioData;
