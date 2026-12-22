"""JEE Advanced 2023 Paper 1 - Mathematics (transcribed from the official paper).

Each question: n, type (multiple | single | integer), text (Markdown + KaTeX), options,
key (labels or accepted numeric values), chapter, topic, difficulty, solution (short).
"""

MATHS = [
    dict(n=1, type="multiple", chapter="Functions", topic="Continuity and differentiability", difficulty="medium",
         text=r"Let $S=(0,1)\cup(1,2)\cup(3,4)$ and $T=\{0,1,2,3\}$. Then which of the following statements is(are) true?",
         options={
             "A": r"There are infinitely many functions from $S$ to $T$",
             "B": r"There are infinitely many strictly increasing functions from $S$ to $T$",
             "C": r"The number of continuous functions from $S$ to $T$ is at most $120$",
             "D": r"Every continuous function from $S$ to $T$ is differentiable",
         },
         key=["A", "C", "D"],
         solution=r"Any map $S\to T$ works, so there are infinitely many (A). A strictly increasing map would be injective on an "
                  r"infinite set into a 4-element set, impossible (B false). A continuous map into a discrete set is constant on each "
                  r"of the 3 intervals: $4^3=64\le 120$ (C). Locally constant functions are differentiable (D)."),
    dict(n=2, type="multiple", chapter="Conic sections", topic="Common tangents", difficulty="medium",
         text=r"Let $T_1$ and $T_2$ be two distinct common tangents to the ellipse $E:\dfrac{x^2}{6}+\dfrac{y^2}{3}=1$ and the parabola "
              r"$P:y^2=12x$. Suppose that the tangent $T_1$ touches $P$ and $E$ at the points $A_1$ and $A_2$, respectively and the "
              r"tangent $T_2$ touches $P$ and $E$ at the points $A_4$ and $A_3$, respectively. Then which of the following statements is(are) true?",
         options={
             "A": r"The area of the quadrilateral $A_1A_2A_3A_4$ is $35$ square units",
             "B": r"The area of the quadrilateral $A_1A_2A_3A_4$ is $36$ square units",
             "C": r"The tangents $T_1$ and $T_2$ meet the $x$-axis at the point $(-3,0)$",
             "D": r"The tangents $T_1$ and $T_2$ meet the $x$-axis at the point $(-6,0)$",
         },
         key=["A", "C"],
         solution=r"Tangent to $y^2=12x$: $y=mx+\frac{3}{m}$. It touches $E$ if $\frac{9}{m^2}=6m^2+3$, so $m=\pm1$ and the tangents "
                  r"$y=\pm(x+3)$ meet the $x$-axis at $(-3,0)$. Contact points: $(3,\pm6)$ on $P$, $(-2,\pm1)$ on $E$. The trapezium has "
                  r"area $\frac{12+2}{2}\cdot5=35$."),
    dict(n=3, type="multiple", chapter="Definite integration", topic="Area under curves", difficulty="hard",
         text=r"Let $f:[0,1]\to[0,1]$ be the function defined by $f(x)=\dfrac{x^3}{3}-x^2+\dfrac{5}{9}x+\dfrac{17}{36}$. Consider the square "
              r"region $S=[0,1]\times[0,1]$. Let $G=\{(x,y)\in S: y>f(x)\}$ be called the green region and $R=\{(x,y)\in S: y<f(x)\}$ "
              r"be called the red region. Let $L_h=\{(x,h)\in S: x\in[0,1]\}$ be the horizontal line drawn at a height $h\in[0,1]$. "
              r"Then which of the following statements is(are) true?",
         options={
             "A": r"There exists an $h\in\left[\frac14,\frac23\right]$ such that the area of the green region above the line $L_h$ equals the area of the green region below the line $L_h$",
             "B": r"There exists an $h\in\left[\frac14,\frac23\right]$ such that the area of the red region above the line $L_h$ equals the area of the red region below the line $L_h$",
             "C": r"There exists an $h\in\left[\frac14,\frac23\right]$ such that the area of the green region above the line $L_h$ equals the area of the red region below the line $L_h$",
             "D": r"There exists an $h\in\left[\frac14,\frac23\right]$ such that the area of the red region above the line $L_h$ equals the area of the green region below the line $L_h$",
         },
         key=["B", "C", "D"],
         solution=r"$\int_0^1 f\,dx=\frac12$, so red and green each have area $\frac12$, and $\frac{13}{36}\le f\le f(\frac13)\approx0.56$. "
                  r"(A) Green below $L_h$ is at most $\int_0^1(\frac23-f)\,dx=\frac16<\frac14$, so it never equals half. "
                  r"(B) At $h=\frac14<\min f$ the red region below the line has area $\frac14$, exactly half. "
                  r"(C), (D) The differences of the areas change sign on $[\frac14,\frac23]$, so by continuity both equalities occur."),
    dict(n=4, type="single", chapter="Limits", topic="Sandwich theorem", difficulty="medium",
         text=r"Let $f:(0,1)\to\mathbb{R}$ be the function defined as $f(x)=\sqrt{n}$ if $x\in\left[\dfrac{1}{n+1},\dfrac{1}{n}\right)$ "
              r"where $n\in\mathbb{N}$. Let $g:(0,1)\to\mathbb{R}$ be a function such that "
              r"$\displaystyle\int_{x^2}^{x}\sqrt{\frac{1-t}{t}}\,dt<g(x)<2\sqrt{x}$ for all $x\in(0,1)$. Then $\displaystyle\lim_{x\to0}f(x)g(x)$",
         options={"A": r"does **NOT** exist", "B": r"is equal to $1$", "C": r"is equal to $2$", "D": r"is equal to $3$"},
         key=["C"],
         solution=r"For small $x$, $f(x)\approx\frac{1}{\sqrt x}$ and both bounds of $g(x)$ behave like $2\sqrt x$, so the product tends to $2$."),
    dict(n=5, type="single", chapter="3D geometry", topic="Shortest distance between lines", difficulty="medium",
         text=r"Let $Q$ be the cube with the set of vertices $\{(x_1,x_2,x_3)\in\mathbb{R}^3: x_1,x_2,x_3\in\{0,1\}\}$. Let $F$ be the set "
              r"of all twelve lines containing the diagonals of the six faces of the cube $Q$. Let $S$ be the set of all four lines "
              r"containing the main diagonals of the cube $Q$; for instance, the line passing through the vertices $(0,0,0)$ and "
              r"$(1,1,1)$ is in $S$. For lines $\ell_1$ and $\ell_2$, let $d(\ell_1,\ell_2)$ denote the shortest distance between them. "
              r"Then the maximum value of $d(\ell_1,\ell_2)$, as $\ell_1$ varies over $F$ and $\ell_2$ varies over $S$, is",
         options={"A": r"$\dfrac{1}{\sqrt6}$", "B": r"$\dfrac{1}{\sqrt8}$", "C": r"$\dfrac{1}{\sqrt3}$", "D": r"$\dfrac{1}{\sqrt{12}}$"},
         key=["A"],
         solution=r"For the main diagonal $t(1,1,1)$ and the face diagonal through $(1,0,0)$ and $(0,1,0)$: the common normal is "
                  r"$(1,1,1)\times(-1,1,0)=(-1,-1,2)$, and $d=\frac{|(1,0,0)\cdot(-1,-1,2)|}{\sqrt6}=\frac{1}{\sqrt6}$. "
                  r"Every other pair is intersecting, parallel or at the same distance, so the maximum is $\frac{1}{\sqrt6}$."),
    dict(n=6, type="single", chapter="Probability", topic="Counting lattice points", difficulty="hard",
         text=r"Let $X=\left\{(x,y)\in\mathbb{Z}\times\mathbb{Z}: \dfrac{x^2}{8}+\dfrac{y^2}{20}<1 \text{ and } y^2<5x\right\}$. Three distinct "
              r"points $P$, $Q$ and $R$ are randomly chosen from $X$. Then the probability that $P$, $Q$ and $R$ form a triangle whose "
              r"area is a positive integer, is",
         options={"A": r"$\dfrac{71}{220}$", "B": r"$\dfrac{73}{220}$", "C": r"$\dfrac{79}{220}$", "D": r"$\dfrac{83}{220}$"},
         key=["B"],
         solution=r"$X$ has 12 points: $x=1$ with $y\in\{0,\pm1,\pm2\}$ and $x=2$ with $y\in\{0,\pm1,\pm2,\pm3\}$ ($x\ge3$ is outside the ellipse). "
                  r"So there are $\binom{12}{3}=220$ triples, and counting the triangles whose area $\frac12|\det|$ is a positive integer gives $73$."),
    dict(n=7, type="single", chapter="Conic sections", topic="Normal to a parabola", difficulty="medium",
         text=r"Let $P$ be a point on the parabola $y^2=4ax$, where $a>0$. The normal to the parabola at $P$ meets the $x$-axis at a "
              r"point $Q$. The area of the triangle $PFQ$, where $F$ is the focus of the parabola, is $120$. If the slope $m$ of the "
              r"normal and $a$ are both positive integers, then the pair $(a,m)$ is",
         options={"A": r"$(2,3)$", "B": r"$(1,3)$", "C": r"$(2,4)$", "D": r"$(3,4)$"},
         key=["A"],
         solution=r"With $P=(at^2,2at)$ the normal has slope $-t=m$ and meets the axis at $(2a+at^2,0)$. "
                  r"Area $=a^2m(1+m^2)=120$, satisfied by $a=2$, $m=3$."),
    dict(n=8, type="integer", chapter="Inverse trigonometric functions", topic="Number of solutions", difficulty="medium",
         text=r"Let $\tan^{-1}(x)\in\left(-\dfrac{\pi}{2},\dfrac{\pi}{2}\right)$, for $x\in\mathbb{R}$. Then the number of real solutions of the equation "
              r"$\sqrt{1+\cos(2x)}=\sqrt2\,\tan^{-1}(\tan x)$ in the set $\left(-\dfrac{3\pi}{2},-\dfrac{\pi}{2}\right)\cup\left(-\dfrac{\pi}{2},\dfrac{\pi}{2}\right)\cup\left(\dfrac{\pi}{2},\dfrac{3\pi}{2}\right)$ is equal to",
         key=[3],
         solution=r"The equation becomes $|\cos x|=\tan^{-1}(\tan x)$. Plotting both sides on each interval gives one intersection per interval, so $3$ solutions."),
    dict(n=9, type="integer", chapter="Definite integration", topic="Area of piecewise functions", difficulty="medium",
         text=r"Let $n\ge2$ be a natural number and $f:[0,1]\to\mathbb{R}$ be the function defined by"
              "\n\n"
              r"$$f(x)=\begin{cases} n(1-2nx) & \text{if } 0\le x\le\frac{1}{2n}\\[4pt] 2n(2nx-1) & \text{if } \frac{1}{2n}\le x\le\frac{3}{4n}\\[4pt] 4n(1-nx) & \text{if } \frac{3}{4n}\le x\le\frac{1}{n}\\[4pt] \frac{n}{n-1}(nx-1) & \text{if } \frac{1}{n}\le x\le1\end{cases}$$"
              "\n\n"
              r"If $n$ is such that the area of the region bounded by the curves $x=0$, $x=1$, $y=0$ and $y=f(x)$ is $4$, then the maximum value of the function $f$ is",
         key=[8],
         solution=r"The four pieces are triangles of areas $\frac14,\frac18,\frac18$ and $\frac{n-1}{2}$, total $\frac n2=4$, so $n=8$. The maximum value is $f(1)=n=8$."),
    dict(n=10, type="integer", chapter="Sequences and series", topic="Sum of special series", difficulty="hard",
         text=r"Let $7\overbrace{5\cdots5}^{r}7$ denote the $(r+2)$ digit number where the first and the last digits are $7$ and the remaining $r$ digits are $5$. "
              r"Consider the sum $S=77+757+7557+\cdots+7\overbrace{5\cdots5}^{98}7$. If $S=\dfrac{7\overbrace{5\cdots5}^{99}7+m}{n}$, where $m$ and $n$ are natural numbers less than $3000$, then the value of $m+n$ is",
         key=[1219],
         solution=r"$7\overbrace{5\cdots5}^{r}7=\frac{68\cdot10^{r+1}+13}{9}$. Summing $r=0,\ldots,98$ and comparing with the given form gives $m=1210$, $n=9$, so $m+n=1219$."),
    dict(n=11, type="integer", chapter="Complex numbers", topic="Real part of a complex expression", difficulty="medium",
         text=r"Let $A=\left\{\dfrac{1967+1686i\sin\theta}{7-3i\cos\theta}:\theta\in\mathbb{R}\right\}$. If $A$ contains exactly one positive integer $n$, then the value of $n$ is",
         key=[281],
         solution=r"The imaginary part vanishes when $5901\cos\theta+11802\sin\theta=0$, i.e. $\tan\theta=-\frac12$. Then the real part is "
                  r"$\frac{13769-5058\sin\theta\cos\theta}{49+9\cos^2\theta}=\frac{13769+2023.2}{56.2}=281$."),
    dict(n=12, type="integer", chapter="Vector algebra", topic="Volume of a parallelepiped", difficulty="hard",
         text=r"Let $P$ be the plane $\sqrt3x+2y+3z=16$ and let $S=\left\{\alpha\hat i+\beta\hat j+\gamma\hat k:\alpha^2+\beta^2+\gamma^2=1 \text{ and the distance of } (\alpha,\beta,\gamma) \text{ from the plane } P \text{ is } \dfrac72\right\}$. "
              r"Let $\vec u,\vec v$ and $\vec w$ be three distinct vectors in $S$ such that $|\vec u-\vec v|=|\vec v-\vec w|=|\vec w-\vec u|$. Let $V$ be the volume of the parallelepiped determined by vectors $\vec u,\vec v$ and $\vec w$. Then the value of $\dfrac{80}{\sqrt3}V$ is",
         key=[45],
         solution=r"$S$ is a circle on the unit sphere in the plane $\sqrt3x+2y+3z=2$ (distance $\frac12$ from the origin, radius $\frac{\sqrt3}{2}$). "
                  r"$\vec u,\vec v,\vec w$ form an equilateral triangle on it; $V=\frac{45\sqrt3}{80}$, so the answer is $45$."),
    dict(n=13, type="integer", chapter="Binomial theorem", topic="Coefficient of a term", difficulty="easy",
         text=r"Let $a$ and $b$ be two nonzero real numbers. If the coefficient of $x^5$ in the expansion of $\left(ax^2+\dfrac{70}{27bx}\right)^4$ is equal to the coefficient of $x^{-5}$ in the expansion of $\left(ax-\dfrac{1}{bx^2}\right)^7$, then the value of $2b$ is",
         key=[3],
         solution=r"Coefficient of $x^5$: $4a^3\cdot\frac{70}{27b}$. Coefficient of $x^{-5}$: $\binom74\frac{a^3}{b^4}=\frac{35a^3}{b^4}$. Equating, $b^3=\frac{27}{8}$, so $b=\frac32$ and $2b=3$."),
    dict(n=14, type="single", chapter="Matrices and determinants", topic="System of linear equations", difficulty="medium",
         text=r"Let $\alpha,\beta$ and $\gamma$ be real numbers. Consider the following system of linear equations"
              "\n\n"
              r"$$x+2y+z=7,\qquad x+\alpha z=11,\qquad 2x-3y+\beta z=\gamma$$"
              "\n\n"
              r"Match each entry in **List-I** to the correct entries in **List-II**."
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) If $\beta=\frac12(7\alpha-3)$ and $\gamma=28$, then the system has | (1) a unique solution |" "\n"
              r"| (Q) If $\beta=\frac12(7\alpha-3)$ and $\gamma\ne28$, then the system has | (2) no solution |" "\n"
              r"| (R) If $\beta\ne\frac12(7\alpha-3)$ where $\alpha=1$ and $\gamma\ne28$, then the system has | (3) infinitely many solutions |" "\n"
              r"| (S) If $\beta\ne\frac12(7\alpha-3)$ where $\alpha=1$ and $\gamma=28$, then the system has | (4) $x=11$, $y=-2$ and $z=0$ as a solution |" "\n"
              r"| | (5) $x=-15$, $y=4$ and $z=0$ as a solution |" "\n"
              "\n"
              r"The correct option is:",
         options={
             "A": r"$(P)\to(3)\quad(Q)\to(2)\quad(R)\to(1)\quad(S)\to(4)$",
             "B": r"$(P)\to(3)\quad(Q)\to(2)\quad(R)\to(5)\quad(S)\to(4)$",
             "C": r"$(P)\to(2)\quad(Q)\to(1)\quad(R)\to(4)\quad(S)\to(5)$",
             "D": r"$(P)\to(2)\quad(Q)\to(1)\quad(R)\to(1)\quad(S)\to(3)$",
         },
         key=["A"],
         solution=r"$\Delta=0$ exactly when $\beta=\frac12(7\alpha-3)$; then $\gamma=28$ gives infinitely many solutions and $\gamma\ne28$ none. "
                  r"Otherwise the solution is unique, and for $\gamma=28$ it is $(11,-2,0)$."),
    dict(n=15, type="single", chapter="Statistics", topic="Mean, median and mean deviation", difficulty="easy",
         text=r"Consider the given data with frequency distribution"
              "\n\n"
              r"| $x_i$ | 3 | 8 | 11 | 10 | 5 | 4 |" "\n"
              r"|---|---|---|---|---|---|---|" "\n"
              r"| $f_i$ | 5 | 2 | 3 | 2 | 4 | 4 |" "\n"
              "\n"
              r"Match each entry in **List-I** to the correct entries in **List-II**."
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) The mean of the above data is | (1) 2.5 |" "\n"
              r"| (Q) The median of the above data is | (2) 5 |" "\n"
              r"| (R) The mean deviation about the mean of the above data is | (3) 6 |" "\n"
              r"| (S) The mean deviation about the median of the above data is | (4) 2.7 |" "\n"
              r"| | (5) 2.4 |" "\n"
              "\n"
              r"The correct option is:",
         options={
             "A": r"$(P)\to(3)\quad(Q)\to(2)\quad(R)\to(4)\quad(S)\to(5)$",
             "B": r"$(P)\to(3)\quad(Q)\to(2)\quad(R)\to(1)\quad(S)\to(5)$",
             "C": r"$(P)\to(2)\quad(Q)\to(3)\quad(R)\to(4)\quad(S)\to(1)$",
             "D": r"$(P)\to(3)\quad(Q)\to(3)\quad(R)\to(5)\quad(S)\to(5)$",
         },
         key=["A"],
         solution=r"$\sum f_i=20$, $\sum f_ix_i=120$, mean $=6$. The 10th and 11th values are both $5$, median $=5$. "
                  r"Mean deviations: $\frac{54}{20}=2.7$ about the mean and $\frac{48}{20}=2.4$ about the median."),
    dict(n=16, type="single", chapter="3D geometry", topic="Distance between a line and a plane", difficulty="medium",
         text=r"Let $\ell_1$ and $\ell_2$ be the lines $\vec r_1=\lambda(\hat i+\hat j+\hat k)$ and $\vec r_2=(\hat j-\hat k)+\mu(\hat i+\hat k)$, respectively. "
              r"Let $X$ be the set of all the planes $H$ that contain the line $\ell_1$. For a plane $H$, let $d(H)$ denote the smallest possible distance between the points of $\ell_2$ and $H$. "
              r"Let $H_0$ be a plane in $X$ for which $d(H_0)$ is the maximum value of $d(H)$ as $H$ varies over all planes in $X$."
              "\n\n"
              r"Match each entry in **List-I** to the correct entries in **List-II**."
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) The value of $d(H_0)$ is | (1) $\sqrt3$ |" "\n"
              r"| (Q) The distance of the point $(0,1,2)$ from $H_0$ is | (2) $\frac{1}{\sqrt3}$ |" "\n"
              r"| (R) The distance of origin from $H_0$ is | (3) $0$ |" "\n"
              r"| (S) The distance of origin from the point of intersection of planes $y=z$, $x=1$ and $H_0$ is | (4) $\sqrt2$ |" "\n"
              r"| | (5) $\frac{1}{\sqrt2}$ |" "\n"
              "\n"
              r"The correct option is:",
         options={
             "A": r"$(P)\to(2)\quad(Q)\to(4)\quad(R)\to(5)\quad(S)\to(1)$",
             "B": r"$(P)\to(5)\quad(Q)\to(4)\quad(R)\to(3)\quad(S)\to(1)$",
             "C": r"$(P)\to(2)\quad(Q)\to(1)\quad(R)\to(3)\quad(S)\to(2)$",
             "D": r"$(P)\to(5)\quad(Q)\to(1)\quad(R)\to(4)\quad(S)\to(2)$",
         },
         key=["B"],
         solution=r"$H_0$ is parallel to $\ell_2$: normal $\parallel(1,1,1)\times(1,0,1)=(1,0,-1)$, so $H_0: x-z=0$. "
                  r"Then $d(H_0)=\frac{1}{\sqrt2}$, the point $(0,1,2)$ is at $\sqrt2$, the origin lies on $H_0$, and the three planes meet at $(1,1,1)$, at distance $\sqrt3$."),
    dict(n=17, type="single", chapter="Complex numbers", topic="Modulus and conjugate", difficulty="medium",
         text=r"Let $z$ be a complex number satisfying $|z|^3+2z^2+4\bar z-8=0$, where $\bar z$ denotes the complex conjugate of $z$. Let the imaginary part of $z$ be nonzero."
              "\n\n"
              r"Match each entry in **List-I** to the correct entries in **List-II**."
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) $\vert z\vert^2$ is equal to | (1) 12 |" "\n"
              r"| (Q) $\vert z-\bar z\vert^2$ is equal to | (2) 4 |" "\n"
              r"| (R) $\vert z\vert^2+\vert z+\bar z\vert^2$ is equal to | (3) 8 |" "\n"
              r"| (S) $\vert z+1\vert^2$ is equal to | (4) 10 |" "\n"
              r"| | (5) 7 |" "\n"
              "\n"
              r"The correct option is:",
         options={
             "A": r"$(P)\to(1)\quad(Q)\to(3)\quad(R)\to(5)\quad(S)\to(4)$",
             "B": r"$(P)\to(2)\quad(Q)\to(1)\quad(R)\to(3)\quad(S)\to(5)$",
             "C": r"$(P)\to(2)\quad(Q)\to(4)\quad(R)\to(5)\quad(S)\to(1)$",
             "D": r"$(P)\to(2)\quad(Q)\to(3)\quad(R)\to(5)\quad(S)\to(4)$",
         },
         key=["B"],
         solution=r"With $z=x+iy$, the imaginary part gives $4xy-4y=0$, so $x=1$; the real part then gives $|z|=2$, $y^2=3$. "
                  r"Hence $|z|^2=4$, $|z-\bar z|^2=4y^2=12$, $|z|^2+|z+\bar z|^2=4+4=8$, $|z+1|^2=4+3=7$."),
]
