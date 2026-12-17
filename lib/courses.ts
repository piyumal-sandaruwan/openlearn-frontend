export const categories = [
  "Software Development",
  "Artificial Intelligence",
  "Business",
  "Design",
  "Data Science",
  "Marketing",
] as const;
export type Category = (typeof categories)[number];
export interface Course {
  previews?: boolean;
  certificate?: boolean;
  slug: string;
  title: string;
  lecturer: string;
  category: Category;
  level: "Beginner" | "Intermediate" | "Advanced";
  duration: string;
  lessons: number;
  rating: number;
  reviews: number;
  price: number;
  photo: number;
  description: string;
  requirements: string;
  modules: CourseModule[];
}
export interface LessonSummary {
  id?: string;
  title: string;
  kind: string;
  minutes?: number;
  preview?: boolean;
}
interface CourseModule {
  items?: LessonSummary[];
  title: string;
  outcome: string;
}
function course(
  title: string,
  lecturer: string,
  index: number,
  level: Course["level"],
  duration: string,
  lessons: number,
  rating: number,
  reviews: number,
  price: number,
  photo: number,
  description: string,
  requirements: string,
  ...modules: CourseModule[]
): Course {
  return {
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    title,
    lecturer,
    category: categories[index],
    level,
    duration,
    lessons,
    rating,
    reviews,
    price,
    photo,
    description,
    requirements,
    modules,
  };
}
export const courses = [
  course(
    "Full-Stack Web Development with React & Node.js",
    "Kasun Perera",
    0,
    "Intermediate",
    "24h 30m",
    64,
    4.9,
    328,
    6500,
    1181675,
    "Build and deploy a task manager from the first component to a working API.",
    "Basic JavaScript, HTML and CSS",
    {
      title: "React components and state",
      outcome: "Build reusable React components",
    },
    {
      title: "Node.js routes",
      outcome: "Design a REST API with Node.js",
    },
    {
      title: "Database queries",
      outcome: "Store and retrieve data with SQL",
    },
    {
      title: "Testing and deployment",
      outcome: "Test and deploy a working application",
    },
  ),
  course(
    "Generative AI Fundamentals",
    "Anjali Fernando",
    1,
    "Beginner",
    "6h 15m",
    22,
    4.8,
    214,
    0,
    8386440,
    "Use generative models to research, draft and evaluate content for everyday projects.",
    "No previous AI experience required",
    {
      title: "How models generate text",
      outcome: "Explain how models generate text",
    },
    {
      title: "Prompt design",
      outcome: "Write clear prompts",
    },
    {
      title: "Checking outputs and bias",
      outcome: "Identify bias and unsupported claims",
    },
  ),
  course(
    "Business Strategy Essentials",
    "Dinuka Silva",
    2,
    "Beginner",
    "8h 20m",
    28,
    4.7,
    163,
    3900,
    3184292,
    "Turn a market opportunity into a business plan with measurable targets.",
    "No business background required",
    {
      title: "Customer needs",
      outcome: "Identify customer needs",
    },
    {
      title: "Competitive positioning",
      outcome: "Define a competitive advantage",
    },
    {
      title: "Choosing success metrics",
      outcome: "Set measurable goals",
    },
  ),
  course(
    "UI/UX Design with Figma",
    "Shenali Jayasuriya",
    3,
    "Beginner",
    "14h 45m",
    42,
    4.9,
    286,
    5200,
    196644,
    "Design a mobile booking experience and test your prototype with users.",
    "A free Figma account",
    {
      title: "User journeys",
      outcome: "Map a customer journey",
    },
    {
      title: "Wireframes and components",
      outcome: "Create reusable components",
    },
    {
      title: "Interactive prototypes",
      outcome: "Prototype a booking flow",
    },
    {
      title: "Usability testing",
      outcome: "Run a usability test",
    },
  ),
  course(
    "Data Analysis with Python",
    "Ravi Kumar",
    4,
    "Intermediate",
    "16h 10m",
    46,
    4.8,
    147,
    5800,
    669615,
    "Clean sales records and explain seasonal trends in a reproducible notebook.",
    "Basic Python skills",
    {
      title: "Exploring pandas",
      outcome: "Explore datasets with pandas",
    },
    {
      title: "Missing values",
      outcome: "Handle incomplete data",
    },
    {
      title: "Visualizing trends",
      outcome: "Visualize seasonal patterns",
    },
  ),
  course(
    "Digital Marketing Foundations",
    "Ayesha Rahman",
    5,
    "Beginner",
    "5h 30m",
    18,
    4.6,
    92,
    0,
    905163,
    "Create a campaign plan for a small brand with a limited budget.",
    "No marketing experience required",
    {
      title: "Audience research",
      outcome: "Define a target audience",
    },
    {
      title: "Channel selection",
      outcome: "Choose marketing channels",
    },
    {
      title: "Campaign reporting",
      outcome: "Measure campaign performance",
    },
  ),
  course(
    "Advanced TypeScript Patterns",
    "Dilan Costa",
    0,
    "Advanced",
    "11h 40m",
    34,
    4.9,
    108,
    4900,
    546819,
    "Refactor a JavaScript library into a type-safe public API.",
    "Experience writing TypeScript",
    {
      title: "Generic constraints",
      outcome: "Constrain generic functions",
    },
    {
      title: "Conditional types",
      outcome: "Transform types conditionally",
    },
    {
      title: "Testing inferred types",
      outcome: "Test a public type contract",
    },
  ),
  course(
    "Machine Learning in Practice",
    "Nethmi Dias",
    1,
    "Advanced",
    "21h 25m",
    58,
    4.8,
    119,
    7500,
    3861969,
    "Build a demand forecasting model and evaluate it against a baseline.",
    "Python, statistics and regression",
    {
      title: "Feature engineering",
      outcome: "Prepare time-series features",
    },
    {
      title: "Model training",
      outcome: "Train a forecasting model",
    },
    {
      title: "Validation and drift",
      outcome: "Detect model drift",
    },
  ),
  course(
    "Agile Project Management",
    "Maya de Silva",
    2,
    "Intermediate",
    "9h 10m",
    32,
    4.7,
    84,
    4200,
    3184465,
    "Plan a product release with a cross-functional team.",
    "Experience working on team projects",
    {
      title: "Scope and priorities",
      outcome: "Prioritize a backlog",
    },
    {
      title: "Sprint planning",
      outcome: "Plan a realistic sprint",
    },
    {
      title: "Retrospectives",
      outcome: "Facilitate retrospectives",
    },
  ),
  course(
    "Visual Design for the Web",
    "Ashan Rodrigo",
    3,
    "Beginner",
    "7h 15m",
    24,
    4.8,
    136,
    3500,
    1779487,
    "Create a responsive portfolio using typography, spacing and color.",
    "No design experience required",
    {
      title: "Type scales",
      outcome: "Build a typography scale",
    },
    {
      title: "Contrast and color",
      outcome: "Check color contrast",
    },
    {
      title: "Responsive grids",
      outcome: "Create responsive layouts",
    },
  ),
  course(
    "Excel for Data Analytics",
    "Farah Ali",
    4,
    "Beginner",
    "6h 40m",
    21,
    4.7,
    182,
    0,
    590022,
    "Turn raw spreadsheet data into a monthly performance report.",
    "Access to Microsoft Excel",
    {
      title: "Data cleaning",
      outcome: "Clean inconsistent spreadsheets",
    },
    {
      title: "Pivot tables",
      outcome: "Summarize data in pivot tables",
    },
    {
      title: "Dashboard charts",
      outcome: "Build an interactive report",
    },
  ),
  course(
    "Social Media Content Strategy",
    "Tharushi Sen",
    5,
    "Intermediate",
    "8h 50m",
    27,
    4.8,
    95,
    3800,
    267350,
    "Build an editorial calendar for a product launch.",
    "Basic knowledge of social platforms",
    {
      title: "Brand voice",
      outcome: "Define a brand voice",
    },
    {
      title: "Content planning",
      outcome: "Plan a publishing calendar",
    },
    {
      title: "Measuring engagement",
      outcome: "Evaluate engagement",
    },
  ),
];
