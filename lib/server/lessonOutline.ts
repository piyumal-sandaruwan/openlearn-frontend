import "server-only";
import type { Course } from "../courses";
import { db } from "./store";
import { decode } from "./builder";

// Public practice topics for the bundled sample catalog. The actual module assignments stay private.
const topics: Record<string, string> = {
  "React components and state":
    "Set up the task manager|Sketch the component tree|Build a reusable task card|Pass data with props|Compose with children|Render a list of tasks|Choose stable keys|Handle a button click|Track state with useState|Create a controlled form|Validate a task title|Add a task without mutation|Toggle completed tasks|Lift state to a parent|Filter active tasks|Connect the form and list",
  "Node.js routes":
    "Create a Node project|Start the HTTP server|Define the task resource|Plan REST endpoints|Add an Express router|Parse JSON requests|List all tasks|Read route parameters|Find one task|Create a task|Validate the request body|Update task status|Delete a task|Handle missing tasks|Return consistent errors|Connect the React client",
  "Database queries":
    "Model users and tasks|Choose column types|Create the users table|Create the tasks table|Link owners with foreign keys|Seed example tasks|Select task fields|Filter by status|Order by due date|Paginate results|Use parameterized queries|Insert a task|Update a task|Delete a task|Join tasks and owners|Count tasks per owner",
  "Testing and deployment":
    "Plan the test cases|Configure a test runner|Test a task card|Simulate form input|Test validation messages|Mock API responses|Prepare a test database|Test a read endpoint|Test task creation|Test failed updates|Run the full workflow|Build the frontend|Configure runtime settings|Deploy the API|Publish the client|Check the deployed workflow",
  "How models generate text":
    "Split a sentence into tokens|Predict the next word|Compare possible completions|Change the context|Vary the sampling settings|Test a longer prompt|Compare two models|Document response differences",
  "Prompt design":
    "Define a task|Identify the audience|Supply background facts|Set constraints|Request a response format|Add a worked example|Refine your first draft",
  "Checking outputs and bias":
    "Identify factual claims|Check a primary source|Spot unsupported details|Compare perspectives|Check for stereotypes|Edit the response|Document your review",
  "Customer needs":
    "Choose a customer segment|Define the problem|Recruit interviewees|Write open questions|Conduct an interview|Capture quotes|Group observations|Rank pain points|Map current solutions|Write a needs statement",
  "Competitive positioning":
    "List competitors|Find substitutes|Compare features|Compare prices|Map audiences|Plot a positioning map|Identify gaps|Draft a value proposition|Test your positioning",
  "Choosing success metrics":
    "Set a business objective|Define a leading metric|Define a lagging metric|Measure a baseline|Choose a target|Identify data sources|Set a review schedule|Build a scorecard|Interpret results",
  "User journeys":
    "Define a booking task|Identify the user|Set a scenario|List entry points|Trace the happy path|Map user decisions|Find pain points|Add recovery paths|Document emotions|Prioritize improvements|Present the journey",
  "Wireframes and components":
    "Create a mobile frame|Set layout guides|Block out the home screen|Design a search field|Build a result card|Add auto layout|Create a button component|Define variants|Design a date picker|Build the booking summary|Review consistency",
  "Interactive prototypes":
    "Choose a start frame|Connect screens|Add a tap interaction|Create an overlay|Configure scrolling|Animate state changes|Add back navigation|Model an error state|Preview on mobile|Share the prototype",
  "Usability testing":
    "Define test goals|Recruit participants|Write tasks|Prepare a script|Run a pilot|Observe a session|Record issues|Rate severity|Revise the prototype|Retest the booking flow",
  "Exploring pandas":
    "Set up a notebook|Read a CSV|Inspect the first rows|Check dimensions|Review columns|Inspect data types|Select fields|Filter records|Sort transactions|Parse dates|Calculate revenue|Summarize sales|Group by region|Merge product data|Validate totals|Export a sample",
  "Missing values":
    "Detect nulls|Count gaps|Measure missing rates|Find blank strings|Standardize missing codes|Check patterns|Inspect outliers|Choose a strategy|Remove unusable records|Fill categorical gaps|Use a median|Interpolate time series|Compare distributions|Validate cleaned records|Document assumptions",
  "Visualizing trends":
    "Choose a time interval|Aggregate monthly sales|Plot a line|Compare regions|Label the axes|Format dates|Add a legend|Use accessible colors|Add a rolling average|Find seasonal peaks|Compare years|Annotate events|Check the scale|Export a chart|Explain the findings",
  "Audience research":
    "Define campaign goals|Segment the market|Collect audience insights|Map motivations|Write a persona|Validate the audience",
  "Channel selection":
    "List candidate channels|Compare reach|Estimate costs|Choose a format|Allocate the budget|Plan the launch",
  "Campaign reporting":
    "Define conversions|Track clicks|Calculate acquisition cost|Compare channels|Summarize performance|Recommend changes",
  "Generic constraints":
    "Identify repeated types|Define a type parameter|Infer generic arguments|Constrain object shapes|Use keyof|Read indexed values|Constrain a callback|Add generic defaults|Preserve literal types|Compose generic helpers|Handle readonly inputs|Refactor a public function",
  "Conditional types":
    "Write a type branch|Narrow a union|Distribute over unions|Prevent distribution|Infer a return type|Extract parameters|Unwrap promises|Filter keys|Map properties|Handle never|Simplify a type alias",
  "Testing inferred types":
    "Create a type fixture|Check assignability|Assert equality|Test invalid inputs|Check optional fields|Check overloads|Test union results|Verify literal inference|Run the compiler|Inspect declarations|Automate type checks",
  "Feature engineering":
    "Define demand|Select a forecast horizon|Inspect timestamps|Sort records|Align intervals|Fill gaps|Flag holidays|Extract weekdays|Encode seasons|Build lag features|Compute rolling means|Measure volatility|Encode categories|Scale values|Identify leakage|Check correlations|Select features|Build a pipeline|Validate transformations|Save the feature set",
  "Model training":
    "Define the target|Split by date|Build a naive forecast|Calculate baseline error|Fit a linear model|Inspect coefficients|Train a tree|Limit depth|Train an ensemble|Choose a loss|Select parameters|Tune the model|Compare errors|Check overfitting|Inspect residuals|Review feature importance|Generate forecasts|Save the model|Record the experiment",
  "Validation and drift":
    "Design a backtest|Create rolling windows|Measure MAE|Measure RMSE|Compare segments|Check forecast bias|Inspect large errors|Estimate uncertainty|Test seasonal changes|Track feature shifts|Measure data drift|Monitor target changes|Set alert thresholds|Investigate a shift|Plan retraining|Compare model versions|Validate a replacement|Plan rollback|Report performance",
  "Scope and priorities":
    "Define the release goal|Identify stakeholders|Gather requirements|Write user stories|Define acceptance criteria|Map dependencies|Estimate value|Assess risk|Rank the backlog|Choose release scope|Communicate tradeoffs",
  "Sprint planning":
    "Set the sprint goal|Check team capacity|Refine stories|Estimate effort|Select work|Break down tasks|Assign ownership|Plan dependencies|Define done|Build the board|Review the plan",
  Retrospectives:
    "Set a focus|Collect observations|Review delivery metrics|Build a timeline|Identify blockers|Explore root causes|Vote on improvements|Choose actions|Assign owners|Follow up",
  "Type scales":
    "Choose a base size|Set a scale ratio|Design headings|Choose body text|Adjust line height|Set line length|Pair fonts|Test mobile readability",
  "Contrast and color":
    "Select a base palette|Define semantic colors|Choose text colors|Measure contrast|Adjust buttons|Design focus states|Check color independence|Document tokens",
  "Responsive grids":
    "Set gutters|Choose columns|Build a desktop grid|Align cards|Create breakpoints|Stack mobile content|Test long titles|Audit the portfolio",
  "Data cleaning":
    "Import a sales sheet|Remove duplicates|Trim spaces|Normalize dates|Convert numeric text|Handle blanks|Verify totals",
  "Pivot tables":
    "Create a pivot table|Group dates by month|Add sales values|Filter regions|Compare categories|Calculate percentages|Refresh source data",
  "Dashboard charts":
    "Choose a chart|Plot monthly sales|Add a comparison|Format data labels|Connect slicers|Arrange the dashboard|Review the report",
  "Brand voice":
    "Identify brand values|Define the audience|Choose voice traits|Set tone guidelines|Collect examples|Rewrite a caption|Adapt to a platform|Review consistency|Create a voice guide",
  "Content planning":
    "Set launch goals|Choose content pillars|Brainstorm topics|Select formats|Draft captions|Plan visuals|Schedule posts|Assign reviewers|Finalize the calendar",
  "Measuring engagement":
    "Select metrics|Record reach|Count interactions|Calculate engagement rate|Compare formats|Identify top posts|Check audience feedback|Test a variation|Summarize insights",
};
export function lessonOutline(course: Course): Course {
  const row = db()
    .prepare(
      "SELECT live FROM authored WHERE slug=? AND status IN ('Published','Archived')",
    )
    .get(course.slug) as { live: string } | undefined;
  const live = row ? decode(row.live) : null;
  return {
    ...course,
    modules: course.modules.map((m, i) => ({
      ...m,
      items: live
        ? live.modules[i].lessons
            .filter((l) => l.visible)
            .map((l) => ({
              id: l.id,
              title: l.title,
              kind: l.kind,
              minutes: l.minutes,
              preview: live.previews && l.preview,
            }))
        : (topics[m.title]
            ?.split("|")
            .map((title) => ({ title, kind: "Practice" })) ?? []),
    })),
  };
}
