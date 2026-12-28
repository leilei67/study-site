"""A short sheet that shows every field. Copy it to .data/handouts/<course>/<version>/content.py and replace everything.

    mkdir -p .data/handouts/example && cp skills/uni-handouts/example/content.py .data/handouts/example/
    python3 skills/uni-handouts/build.py .data/handouts/example
"""
from build import problem, walkthrough

UNIT = dict(
    code="EX01", sheet="Sheet 1", title="Proof by induction",
    course="Example course",            # the name of its folder in library/Problem sheets
    chapterTitle="Sheet 1 · Proof by induction",
    updated="2026-12-26",
    target=[13, 13],                    # the red points, and the stretch target
    # Optional: courseTitle="Example Course I" and module="EX101" for the cover, short="Induction" for the top of each page,
    # chapter=1 if the lecture notes number it, keyGroups=[("Sums", ["1"]), …] for sections in the marking guide.
    reading="Review the principle of induction (1.1) and strong induction (1.4).",
    topics=[("What do you assume?", "In the step, $P(n)$ is known for one fixed $n$. Write $P(n)$ and $P(n+1)$ out in full before you start.")],
    recipe="Check the first case. Fix $n$ and assume $P(n)$. Find $P(n)$ inside $P(n+1)$.",
    warning="A step that never uses $P(n)$ is either wrong or shows that induction was not needed.",
    credits="The questions were written as an example.",
    origNote="Questions 1–2 keep the sheet's wording, order and numbering. Times, spades and marks are for independent study.",
    suppNote="S1 practises choosing the first case.",
    keyNote="Suggested marks, for self-marking. Try the ARCH hints before you read a solution.",
    # The cover is LaTeX. Say what to do first, how to reach the red target and what to check.
    cover=r"""\noindent\textbf{First pass (20 minutes).} Do Questions 1 and 2.
\medskip

\noindent\textbf{Red target.} Add S1 to reach \reqweight{13}.
\medskip

\noindent\textbf{What to check in your work}
\begin{itemize}
\item Where does your step use the assumption?
\end{itemize}""")

EXAMPLES = [
    walkthrough("EXPOW", "Powers of two", "Classical", r"Prove that $\sum_{k=0}^n2^k=2^{n+1}-1$ for every $n\ge0$.",
        "Every step below is one line of the proof.",
        [("What is the first case? Check it.", "It is $n=0$. Both sides are $1$."),
         ("Fix $n$. What do you assume, and what must you show?", r"Assume $\sum_{k=0}^n2^k=2^{n+1}-1$. Show $\sum_{k=0}^{n+1}2^k=2^{n+2}-1$."),
         ("Find the assumption inside the new sum and finish.", r"$\sum_{k=0}^{n+1}2^k=(2^{n+1}-1)+2^{n+1}=2^{n+2}-1$.")]),
]

PROBLEMS = [
    problem("EXSUM", "1", "A sum", "Sums", "Sheet 1, Q1", D=1, points=3, minutes=5, marks=4, refs="Thm 1.1", required=True,
        statement=r"Prove that $1+2+\cdots+n=\frac{n(n+1)}2$ for every $n\ge1$.",
        hints=[(0, "Start", "What does the sum for $n+1$ contain?", "The sum for $n$, and one more term, $n+1$."),
               (60, "Key step", "Add $n+1$ to the formula for $n$.", r"$\frac{n(n+1)}2+(n+1)=\frac{(n+1)(n+2)}2$, which is the formula for $n+1$.")],
        key="The sum for $n+1$ is the sum for $n$ with one more term.",
        solution=r"For $n=1$ both sides are $1$. Assume the formula for $n$. Then $1+\cdots+n+(n+1)=\frac{n(n+1)}2+(n+1)=\frac{(n+1)(n+2)}2$. This is the formula for $n+1$.",
        rubric="First case 1, assumption stated 1, step 2.", credit="Official solution."),
    problem("EXDIV", "2", "Divisible by 6", "Divisibility", "Sheet 1, Q2", D=2, points=5, minutes=10, marks=6, refs="Thm 1.1", required=True,
        statement="(a) Prove that $6$ divides $n^3-n$ for every $n\\ge1$.\n(b) Deduce that $6$ divides $n^3+5n$ for every $n\\ge1$.",
        hints=[(0, "(a) Start", "Subtract the expression for $n$ from the one for $n+1$.", "$(n+1)^3-(n+1)-(n^3-n)=3n^2+3n=3n(n+1)$."),
               (50, "(a) Key step", "Why is $n(n+1)$ even?", "One of two consecutive integers is even. So $6$ divides $3n(n+1)$."),
               (85, "(b) Finish", "Compare $n^3+5n$ with $n^3-n$.", "They differ by $6n$.")],
        key="Look at the difference between consecutive cases.",
        solution="(a) For $n=1$ the expression is $0$. Assume that $6$ divides $n^3-n$. The expression for $n+1$ is larger by $3n(n+1)$. One of $n,n+1$ is even, so $6$ divides $3n(n+1)$, and so $6$ divides $(n+1)^3-(n+1)$.\n(b) $n^3+5n=(n^3-n)+6n$, and $6$ divides both terms.",
        rubric="(a) First case 1, difference 2, why it is even 1. (b) Comparison 2.", credit="Official solution."),
    problem("EXFIRST", "S1", "Where does it start?", "Inequalities", "Classical", D=3, points=5, minutes=12, marks=6, refs="Thm 1.1", required=True,
        gap="Both questions start at n = 1 and prove an equality or a divisibility. Neither asks for an inequality or a first case that you must find.",
        route="After Q2. What if you are not told where to start?",
        statement="For which positive integers $n$ is $2^n>n^2$? Prove your answer.",
        hints=[(0, "Start", "Make a table for $n=1$ to $6$.", "The values of $2^n$ are $2,4,8,16,32,64$ and those of $n^2$ are $1,4,9,16,25,36$. It holds for $n=1,5,6$."),
               (45, "The step", "If $2^n>n^2$, what do you need so that $2^{n+1}>(n+1)^2$?", r"$2^{n+1}>2n^2$, so $2n^2\ge(n+1)^2$ is enough."),
               (80, "Finish", r"When is $2n^2\ge(n+1)^2$?", r"$2n^2-(n+1)^2=(n-1)^2-2$, which is positive for $n\ge3$.")],
        key="Find the first case that works for good, then compare $2n^2$ with $(n+1)^2$.",
        solution=r"It holds for $n=1$ and for every $n\ge5$. It fails for $n=2,3,4$, because $4=4$, $8<9$ and $16=16$. For $n=5$, $32>25$. Assume $2^n>n^2$ for some $n\ge5$. Then $2^{n+1}>2n^2=(n+1)^2+(n-1)^2-2>(n+1)^2$.",
        rubric="Small cases 2, first case for the induction 1, step 3.", credit="Original example."),
]
