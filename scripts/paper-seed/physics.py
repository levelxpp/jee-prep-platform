"""JEE Advanced 2023 Paper 1 - Physics (transcribed from the official paper).

`figure` names a crop of the official paper (see crops.py), served from /questions/jee-adv-2023-p1/.
"""

PHYSICS = [
    dict(n=1, type="multiple", chapter="Kinematics", topic="Projectile motion and collisions", difficulty="medium", figure="physics-1",
         text=r"A slide with a frictionless curved surface, which becomes horizontal at its lower end, is fixed on the terrace of a building of height $3h$ "
              r"from the ground, as shown in the figure. A spherical ball of mass $m$ is released on the slide from rest at a height $h$ from the top of the "
              r"terrace. The ball leaves the slide with a velocity $\vec u_0=u_0\hat x$ and falls on the ground at a distance $d$ from the building making an "
              r"angle $\theta$ with the horizontal. It bounces off with a velocity $\vec v$ and reaches a maximum height $h_1$. The acceleration due to gravity "
              r"is $g$ and the coefficient of restitution of the ground is $1/\sqrt3$. Which of the following statement(s) is(are) correct?",
         options={
             "A": r"$\vec u_0=\sqrt{2gh}\,\hat x$",
             "B": r"$\vec v=\sqrt{2gh}\,(\hat x-\hat z)$",
             "C": r"$\theta=60^\circ$",
             "D": r"$d/h_1=2\sqrt3$",
         },
         key=["A", "C", "D"],
         solution=r"Energy conservation on the slide gives $u_0=\sqrt{2gh}$. Falling $3h$: $v_z=\sqrt{6gh}$, so $\tan\theta=\sqrt3$, $\theta=60^\circ$. "
                  r"Time of flight $\sqrt{6h/g}$ gives $d=2\sqrt3h$. After the bounce $v_z'=\sqrt{2gh}$ (upwards), so $h_1=h$ and $d/h_1=2\sqrt3$. "
                  r"$\vec v=\sqrt{2gh}(\hat x+\hat z)$, so B is wrong."),
    dict(n=2, type="multiple", chapter="Optics", topic="Prism and Brewster's angle", difficulty="medium", figure="physics-2",
         text=r"A plane polarized blue light ray is incident on a prism such that there is no reflection from the surface of the prism. The angle of deviation "
              r"of the emergent ray is $\delta=60^\circ$ (see Figure-1). The angle of minimum deviation for red light from the same prism is "
              r"$\delta_{\min}=30^\circ$ (see Figure-2). The refractive index of the prism material for blue light is $\sqrt3$. Which of the following "
              r"statement(s) is(are) correct?",
         options={
             "A": r"The blue light is polarized in the plane of incidence.",
             "B": r"The angle of the prism is $45^\circ$.",
             "C": r"The refractive index of the material of the prism for red light is $\sqrt2$.",
             "D": r"The angle of refraction for blue light in air at the exit plane of the prism is $60^\circ$.",
         },
         key=["A", "C", "D"],
         solution=r"No reflection means incidence at Brewster's angle, $\tan i=\sqrt3$, $i=60^\circ$, with light polarized in the plane of incidence (A). "
                  r"Then $r_1=30^\circ$; $\delta=i+e-A=60^\circ$ with $e=60^\circ$ gives $A=60^\circ$ (B false, D true). "
                  r"For red light $\mu=\frac{\sin 45^\circ}{\sin30^\circ}=\sqrt2$ (C)."),
    dict(n=3, type="multiple", chapter="Current electricity", topic="RC circuits", difficulty="hard", figure="physics-3",
         text=r"In a circuit shown in the figure, the capacitor $C$ is initially uncharged and the key $K$ is open. In this condition, a current of $1\ \text{A}$ "
              r"flows through the $1\ \Omega$ resistor. The key is closed at time $t=t_0$. Which of the following statement(s) is(are) correct?"
              "\n\n"
              r"[Given: $e^{-1}=0.36$]",
         options={
             "A": r"The value of the resistance $R$ is $3\ \Omega$.",
             "B": r"For $t<t_0$, the value of current $I_1$ is $2\ \text{A}$.",
             "C": r"At $t=t_0+7.2\ \mu\text{s}$, the current in the capacitor is $0.6\ \text{A}$.",
             "D": r"For $t\to\infty$, the charge on the capacitor is $12\ \mu\text{C}$.",
         },
         key=["A", "B", "C", "D"],
         solution=r"With $1\ \text{A}$ in the $1\ \Omega$ branch the common voltage is $6\ \text{V}$, so $I_1=2\ \text{A}$ and $R=3\ \Omega$. "
                  r"The other three branches act as a $6\ \text{V}$ source with $R_{th}=3\parallel1\parallel3=0.6\ \Omega$, so the capacitor branch has "
                  r"$3.6\ \Omega$ and $\tau=3.6\times2\ \mu\text{F}=7.2\ \mu\text{s}$. The current starts at $\frac{6}{3.6}=1.67\ \text{A}$ and is "
                  r"$1.67\times0.36=0.6\ \text{A}$ at $t_0+\tau$; finally $q=CV=2\times6=12\ \mu\text{C}$."),
    dict(n=4, type="single", chapter="Rotational mechanics", topic="Angular momentum in collisions", difficulty="medium",
         text=r"A bar of mass $M=1.00\ \text{kg}$ and length $L=0.20\ \text{m}$ is lying on a horizontal frictionless surface. One end of the bar is pivoted "
              r"at a point about which it is free to rotate. A small mass $m=0.10\ \text{kg}$ is moving on the same horizontal surface with "
              r"$5.00\ \text{m s}^{-1}$ speed on a path perpendicular to the bar. It hits the bar at a distance $L/2$ from the pivoted end and returns back on "
              r"the same path with speed $\text{v}$. After this elastic collision, the bar rotates with an angular velocity $\omega$. Which of the following "
              r"statement is correct?",
         options={
             "A": r"$\omega=6.98\ \text{rad s}^{-1}$ and $\text{v}=4.30\ \text{m s}^{-1}$",
             "B": r"$\omega=3.75\ \text{rad s}^{-1}$ and $\text{v}=4.30\ \text{m s}^{-1}$",
             "C": r"$\omega=3.75\ \text{rad s}^{-1}$ and $\text{v}=10.0\ \text{m s}^{-1}$",
             "D": r"$\omega=6.80\ \text{rad s}^{-1}$ and $\text{v}=4.10\ \text{m s}^{-1}$",
         },
         key=["A"],
         solution=r"Angular momentum about the pivot: $mu\frac L2=-mv\frac L2+\frac{ML^2}{3}\omega$. Elastic collision (relative speed reversed at the "
                  r"contact point): $u+v=\omega\frac L2$. Solving gives $\omega\approx6.98\ \text{rad s}^{-1}$ and $v\approx4.30\ \text{m s}^{-1}$."),
    dict(n=5, type="single", chapter="Electrostatics", topic="Capacitor with dielectric", difficulty="easy", figure="physics-5",
         text=r"A container has a base of $50\ \text{cm}\times5\ \text{cm}$ and height $50\ \text{cm}$, as shown in the figure. It has two parallel electrically "
              r"conducting walls each of area $50\ \text{cm}\times50\ \text{cm}$. The remaining walls of the container are thin and non-conducting. The "
              r"container is being filled with a liquid of dielectric constant $3$ at a uniform rate of $250\ \text{cm}^3\,\text{s}^{-1}$. What is the value "
              r"of the capacitance of the container after $10$ seconds?"
              "\n\n"
              r"[Given: Permittivity of free space $\epsilon_0=9\times10^{-12}\ \text{C}^2\text{N}^{-1}\text{m}^{-2}$, the effects of the non-conducting walls "
              r"on the capacitance are negligible]",
         options={"A": r"$27\ \text{pF}$", "B": r"$63\ \text{pF}$", "C": r"$81\ \text{pF}$", "D": r"$135\ \text{pF}$"},
         key=["B"],
         solution=r"After $10\ \text{s}$ the liquid is $\frac{2500}{50\times5}=10\ \text{cm}$ deep. Two capacitors in parallel: "
                  r"$C=\frac{\epsilon_0\cdot0.5}{0.05}(3\times0.1+0.4)=9\times10^{-12}\times7=63\ \text{pF}$."),
    dict(n=6, type="single", chapter="Thermodynamics", topic="Adiabatic and isothermal processes", difficulty="easy",
         text=r"One mole of an ideal gas expands adiabatically from an initial state $(T_A,V_0)$ to final state $(T_f,5V_0)$. Another mole of the same gas "
              r"expands isothermally from a different initial state $(T_B,V_0)$ to the same final state $(T_f,5V_0)$. The ratio of the specific heats at "
              r"constant pressure and constant volume of this ideal gas is $\gamma$. What is the ratio $T_A/T_B$?",
         options={"A": r"$5^{\gamma-1}$", "B": r"$5^{1-\gamma}$", "C": r"$5^{\gamma}$", "D": r"$5^{1+\gamma}$"},
         key=["A"],
         solution=r"Adiabatic: $T_AV_0^{\gamma-1}=T_f(5V_0)^{\gamma-1}$, so $T_A=5^{\gamma-1}T_f$. Isothermal: $T_B=T_f$. Hence $T_A/T_B=5^{\gamma-1}$."),
    dict(n=7, type="single", chapter="Gravitation", topic="Variation of g with height", difficulty="easy",
         text=r"Two satellites P and Q are moving in different circular orbits around the Earth (radius $R$). The heights of P and Q from the Earth surface "
              r"are $h_P$ and $h_Q$, respectively, where $h_P=R/3$. The accelerations of P and Q due to Earth's gravity are $g_P$ and $g_Q$, respectively. "
              r"If $g_P/g_Q=36/25$, what is the value of $h_Q$?",
         options={"A": r"$3R/5$", "B": r"$R/6$", "C": r"$6R/5$", "D": r"$5R/6$"},
         key=["A"],
         solution=r"$g\propto\frac1{r^2}$: $\left(\frac{r_Q}{r_P}\right)^2=\frac{36}{25}$ with $r_P=\frac{4R}{3}$, so $r_Q=\frac{8R}{5}$ and $h_Q=\frac{3R}{5}$."),
    dict(n=8, type="integer", chapter="Modern physics", topic="Photoelectric effect and Bohr model", difficulty="medium",
         text=r"A Hydrogen-like atom has atomic number $Z$. Photons emitted in the electronic transitions from level $n=4$ to level $n=3$ in these atoms are "
              r"used to perform photoelectric effect experiment on a target metal. The maximum kinetic energy of the photoelectrons generated is "
              r"$1.95\ \text{eV}$. If the photoelectric threshold wavelength for the target metal is $310\ \text{nm}$, the value of $Z$ is"
              "\n\n"
              r"[Given: $hc=1240\ \text{eV-nm}$ and $Rhc=13.6\ \text{eV}$, where $R$ is the Rydberg constant, $h$ is the Planck's constant and $c$ is the speed of light in vacuum]",
         key=[3],
         solution=r"Work function $=\frac{1240}{310}=4\ \text{eV}$, so the photon energy is $5.95\ \text{eV}=13.6Z^2\left(\frac19-\frac1{16}\right)=0.661Z^2$, giving $Z^2=9$, $Z=3$."),
    dict(n=9, type="integer", chapter="Optics", topic="Lens-mirror combinations", difficulty="hard", figure="physics-9",
         text=r"An optical arrangement consists of two concave mirrors $\text{M}_1$ and $\text{M}_2$, and a convex lens $\text{L}$ with a common principal axis, "
              r"as shown in the figure. The focal length of $\text{L}$ is $10\ \text{cm}$. The radii of curvature of $\text{M}_1$ and $\text{M}_2$ are "
              r"$20\ \text{cm}$ and $24\ \text{cm}$, respectively. The distance between $\text{L}$ and $\text{M}_2$ is $20\ \text{cm}$. A point object S is placed "
              r"at the mid-point between $\text{L}$ and $\text{M}_2$ on the axis. When the distance between $\text{L}$ and $\text{M}_1$ is $n/7\ \text{cm}$, one of "
              r"the images coincides with S. The value of $n$ is",
         key=[80, 150, 220],
         solution=r"Several ray paths can bring an image back onto S (through the lens to $\text{M}_1$ and back, or via $\text{M}_2$ first), giving "
                  r"$L\text{M}_1=\frac{80}{7}$, $\frac{150}{7}$ or $\frac{220}{7}\ \text{cm}$. The official key accepts $80$, $150$ or $220$."),
    dict(n=10, type="integer", chapter="Experimental physics", topic="Errors in measurement", difficulty="easy",
         text=r"In an experiment for determination of the focal length of a thin convex lens, the distance of the object from the lens is "
              r"$10\pm0.1\ \text{cm}$ and the distance of its real image from the lens is $20\pm0.2\ \text{cm}$. The error in the determination of focal "
              r"length of the lens is $n\ \%$. The value of $n$ is",
         key=[1],
         solution=r"$f=\frac{uv}{u+v}=\frac{20}{3}\ \text{cm}$ and $\frac{\Delta f}{f^2}=\frac{\Delta u}{u^2}+\frac{\Delta v}{v^2}=0.0015$, so "
                  r"$\Delta f=\frac{400}{9}\times0.0015\approx0.067\ \text{cm}$, which is $1\%$ of $f$."),
    dict(n=11, type="integer", chapter="Thermodynamics", topic="First law for gas mixtures", difficulty="easy",
         text=r"A closed container contains a homogeneous mixture of two moles of an ideal monatomic gas $(\gamma=5/3)$ and one mole of an ideal diatomic gas "
              r"$(\gamma=7/5)$. Here, $\gamma$ is the ratio of the specific heats at constant pressure and constant volume of an ideal gas. The gas mixture "
              r"does a work of $66$ Joule when heated at constant pressure. The change in its internal energy is ______ Joule.",
         key=[121],
         solution=r"$W=n_{\text{total}}R\Delta T=3R\Delta T=66$, so $R\Delta T=22$. $\Delta U=\left(2\cdot\frac32+1\cdot\frac52\right)R\Delta T=5.5\times22=121\ \text{J}$."),
    dict(n=12, type="integer", chapter="Kinematics", topic="Relative velocity (shadow problems)", difficulty="easy",
         text=r"A person of height $1.6\ \text{m}$ is walking away from a lamp post of height $4\ \text{m}$ along a straight path on the flat ground. The lamp "
              r"post and the person are always perpendicular to the ground. If the speed of the person is $60\ \text{cm s}^{-1}$, the speed of the tip of the "
              r"person's shadow on the ground with respect to the person is ______ $\text{cm s}^{-1}$.",
         key=[40],
         solution=r"Similar triangles: the shadow tip moves at $v\frac{H}{H-h}=60\times\frac{4}{2.4}=100\ \text{cm s}^{-1}$; relative to the person, $40\ \text{cm s}^{-1}$."),
    dict(n=13, type="integer", chapter="Oscillations", topic="Torsional pendulum", difficulty="easy", figure="physics-13",
         text=r"Two point-like objects of masses $20\ \text{gm}$ and $30\ \text{gm}$ are fixed at the two ends of a rigid massless rod of length $10\ \text{cm}$. "
              r"This system is suspended vertically from a rigid ceiling using a thin wire attached to its center of mass, as shown in the figure. The "
              r"resulting torsional pendulum undergoes small oscillations. The torsional constant of the wire is $1.2\times10^{-8}\ \text{N m rad}^{-1}$. "
              r"The angular frequency of the oscillations in $n\times10^{-3}\ \text{rad s}^{-1}$. The value of $n$ is",
         key=[10],
         solution=r"$I=\mu L^2=\frac{0.02\times0.03}{0.05}\times0.1^2=1.2\times10^{-4}\ \text{kg m}^2$, so $\omega=\sqrt{\frac{1.2\times10^{-8}}{1.2\times10^{-4}}}=10^{-2}\ \text{rad s}^{-1}$, $n=10$."),
    dict(n=14, type="single", chapter="Nuclear physics", topic="Radioactive decay", difficulty="easy",
         text=r"List-I shows different radioactive decay processes and List-II provides possible emitted particles. Match each entry in List-I with an "
              r"appropriate entry from List-II, and choose the correct option."
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) ${}^{238}_{92}U\to{}^{234}_{91}Pa$ | (1) one $\alpha$ particle and one $\beta^+$ particle |" "\n"
              r"| (Q) ${}^{214}_{82}Pb\to{}^{210}_{82}Pb$ | (2) three $\beta^-$ particles and one $\alpha$ particle |" "\n"
              r"| (R) ${}^{210}_{81}Tl\to{}^{206}_{82}Pb$ | (3) two $\beta^-$ particles and one $\alpha$ particle |" "\n"
              r"| (S) ${}^{228}_{91}Pa\to{}^{224}_{88}Ra$ | (4) one $\alpha$ particle and one $\beta^-$ particle |" "\n"
              r"| | (5) one $\alpha$ particle and two $\beta^+$ particles |",
         options={
             "A": r"$P\to4,\ Q\to3,\ R\to2,\ S\to1$",
             "B": r"$P\to4,\ Q\to1,\ R\to2,\ S\to5$",
             "C": r"$P\to5,\ Q\to3,\ R\to1,\ S\to4$",
             "D": r"$P\to5,\ Q\to1,\ R\to3,\ S\to2$",
         },
         key=["A"],
         solution=r"Each decay loses 4 in mass number, so exactly one $\alpha$ (which lowers $Z$ by 2). The remaining change in $Z$ is "
                  r"$+1$ (one $\beta^-$), $+2$ (two $\beta^-$), $+3$ (three $\beta^-$) and $-1$ (one $\beta^+$) respectively."),
    dict(n=15, type="single", chapter="Modern physics", topic="Black body radiation", difficulty="medium",
         text=r"Match the temperature of a black body given in List-I with an appropriate statement in List-II, and choose the correct option."
              "\n\n"
              r"[Given: Wien's constant as $2.9\times10^{-3}\ \text{m-K}$ and $\frac{hc}{e}=1.24\times10^{-6}\ \text{V-m}$]"
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) $2000\ \text{K}$ | (1) The radiation at peak wavelength can lead to emission of photoelectrons from a metal of work function $4\ \text{eV}$. |" "\n"
              r"| (Q) $3000\ \text{K}$ | (2) The radiation at peak wavelength is visible to human eye. |" "\n"
              r"| (R) $5000\ \text{K}$ | (3) The radiation at peak emission wavelength will result in the widest central maximum of a single slit diffraction. |" "\n"
              r"| (S) $10000\ \text{K}$ | (4) The power emitted per unit area is $1/16$ of that emitted by a blackbody at temperature $6000\ \text{K}$. |" "\n"
              r"| | (5) The radiation at peak emission wavelength can be used to image human bones. |",
         options={
             "A": r"$P\to3,\ Q\to5,\ R\to2,\ S\to3$",
             "B": r"$P\to3,\ Q\to2,\ R\to4,\ S\to1$",
             "C": r"$P\to3,\ Q\to4,\ R\to2,\ S\to1$",
             "D": r"$P\to1,\ Q\to2,\ R\to5,\ S\to3$",
         },
         key=["C"],
         solution=r"$\lambda_{\max}$: $1450$, $967$, $580$ and $290\ \text{nm}$. Longest wavelength (2000 K) gives the widest diffraction maximum; "
                  r"$(3000/6000)^4=\frac1{16}$; $580\ \text{nm}$ is visible; $290\ \text{nm}$ photons have $4.28\ \text{eV}>4\ \text{eV}$."),
    dict(n=16, type="single", chapter="Alternating current", topic="Series LCR resonance", difficulty="medium",
         text=r"A series LCR circuit is connected to a $45\sin(\omega t)$ Volt source. The resonant angular frequency of the circuit is $10^5\ \text{rad s}^{-1}$ "
              r"and current amplitude at resonance is $I_0$. When the angular frequency of the source is $\omega=8\times10^4\ \text{rad s}^{-1}$, the current "
              r"amplitude in the circuit is $0.05\,I_0$. If $L=50\ \text{mH}$, match each entry in List-I with an appropriate value from List-II and choose "
              r"the correct option."
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) $I_0$ in mA | (1) 44.4 |" "\n"
              r"| (Q) The quality factor of the circuit | (2) 18 |" "\n"
              r"| (R) The bandwidth of the circuit in $\text{rad s}^{-1}$ | (3) 400 |" "\n"
              r"| (S) The peak power dissipated at resonance in Watt | (4) 2250 |" "\n"
              r"| | (5) 500 |",
         options={
             "A": r"$P\to2,\ Q\to3,\ R\to5,\ S\to1$",
             "B": r"$P\to3,\ Q\to1,\ R\to4,\ S\to2$",
             "C": r"$P\to4,\ Q\to5,\ R\to3,\ S\to1$",
             "D": r"$P\to4,\ Q\to2,\ R\to1,\ S\to5$",
         },
         key=["B"],
         solution=r"$X_L-X_C=\omega L-\frac{1}{\omega C}=4000-6250=-2250\ \Omega$ at $8\times10^4$. Since $I=0.05I_0$, $Z=20R$, giving $R\approx112.5\ \Omega$. "
                  r"Then $I_0=\frac{45}{112.5}=0.4\ \text{A}=400\ \text{mA}$, $Q=\frac{\omega_0L}{R}=44.4$, bandwidth $\frac{R}{L}=2250\ \text{rad s}^{-1}$ and "
                  r"peak power $I_0^2R=0.16\times112.5=18\ \text{W}$."),
    dict(n=17, type="single", chapter="Electromagnetic induction", topic="Motional emf with terminal velocity", difficulty="medium", figure="physics-17",
         text=r"A thin conducting rod MN of mass $20\ \text{gm}$, length $25\ \text{cm}$ and resistance $10\ \Omega$ is held on frictionless, long, perfectly "
              r"conducting vertical rails as shown in the figure. There is a uniform magnetic field $B_0=4\ \text{T}$ directed perpendicular to the plane of "
              r"the rod-rail arrangement. The rod is released from rest at time $t=0$ and it moves down along the rails. Assume air drag is negligible. "
              r"Match each quantity in List-I with an appropriate value from List-II, and choose the correct option."
              "\n\n"
              r"[Given: The acceleration due to gravity $g=10\ \text{m s}^{-2}$ and $e^{-1}=0.4$]"
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) At $t=0.2\ \text{s}$, the magnitude of the induced emf in Volt | (1) 0.07 |" "\n"
              r"| (Q) At $t=0.2\ \text{s}$, the magnitude of the magnetic force in Newton | (2) 0.14 |" "\n"
              r"| (R) At $t=0.2\ \text{s}$, the power dissipated as heat in Watt | (3) 1.20 |" "\n"
              r"| (S) The magnitude of terminal velocity of the rod in $\text{m s}^{-1}$ | (4) 0.12 |" "\n"
              r"| | (5) 2.00 |",
         options={
             "A": r"$P\to5,\ Q\to2,\ R\to3,\ S\to1$",
             "B": r"$P\to3,\ Q\to1,\ R\to4,\ S\to5$",
             "C": r"$P\to4,\ Q\to3,\ R\to1,\ S\to2$",
             "D": r"$P\to3,\ Q\to4,\ R\to2,\ S\to5$",
         },
         key=["D"],
         solution=r"$v_t=\frac{mgR}{B^2L^2}=2\ \text{m s}^{-1}$ and $\tau=\frac{mR}{B^2L^2}=0.2\ \text{s}$. At $t=\tau$: $v=2(1-e^{-1})=1.2$, "
                  r"emf $=BLv=1.2\ \text{V}$, force $=\frac{B^2L^2v}{R}=0.12\ \text{N}$, power $=\frac{\varepsilon^2}{R}=0.144\approx0.14\ \text{W}$."),
]
