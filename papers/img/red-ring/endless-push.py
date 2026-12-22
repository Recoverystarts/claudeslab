# Four rules for how the gap between two galaxies grows. Gap today = 1, growth rate today = 1.
# brake = 0.15/a^2 (matter at 30% of the total); push = P * a * g(a). H0 = 70, so 1 time unit = 13.97 billion years.
def run(g, P, dt=2e-4, T=13.97):
    acc = lambda a: -.15/a**2 + P*a*g(a)
    out, turn = {0: 1.0}, None
    for s in (-1, 1):
        a, v, t, h = 1., 1., 0., dt*s
        prev = acc(a)
        while abs(t)*T < (12 if s < 0 else 20.1) and .03 < a < 60:
            v += .5*h*acc(a); a += h*v; v += .5*h*acc(a); t += h
            k = round(t*T)
            if abs(t*T-k) < dt*T/2: out[k] = a
            if s < 0 and prev > 0 >= acc(a): turn = t*T
            prev = acc(a)
    return out, turn
RULES = {"push fades": (lambda a: a**-3, .14), "endless push": (lambda a: 1, .7), "emptiness feeds the push": (lambda a: a, .7)}
if __name__ == "__main__":
    for n, (g, P) in RULES.items():
        o, t = run(g, P); print(n, "| starts speeding up:", t, "| gap in 20 billion years:", round(o[20], 2))
