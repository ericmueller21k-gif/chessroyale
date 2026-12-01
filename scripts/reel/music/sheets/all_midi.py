"""Every song here as a Standard MIDI File, from the song's own notes as its synth makes them (Eric, Dec 1: proof the
music is ours beyond the MP3s; "yes" to MIDI for every theme). Nothing is transcribed from audio.

    python3 sheets/all_midi.py <out folder> [song ...]      (song: a module name, e.g. song_k; default: every song)

How: the song renders as it always does, with synth.py's Mix (and Ride) watched while it does. Every voice asks
`hz(m)` for its note's pitch, so the notes asked for since the last `put` are the notes in the sound `put` places; the
place (bus, beat, the delay a Ride's `late` adds) is `put`'s, how loud is the sound's peak times its bus's level in the
mixdown, and how long is how long it stays within 26 dB of that peak. The kit's `kick`, `snare`, `hat` and `crash` are
General MIDI drums. A sound with no pitch (a song's own knock, shaker, splat or cricket) goes on channel 10 too, on its
bus's own track: a drum bus's as its drums, any other's as sound effects, with the drum each is nearest (by how low or
high it sounds and how long it rings). Notes a song plays through the sound bank (sampled.py's `stem`) are taken as the
song hands them over. Nothing is written to disk but the MIDI: the songs' audio is made and thrown away.

One track a bus (the song's parts: lead, bass, strings…), named for it, each on a channel of its own (shared round once
there are more than fifteen) with the General MIDI instrument nearest it. Track 1 holds the song's name and tempo (a
tempo map for a song that speeds up or slows down, so bars stay bars). A loop's notes that ring past its end are
folded back to its start, as the audio does. Timing is the audio's: a note's start is where its sound starts.
"""
import importlib
import os
import re
import sys
import traceback

import numpy as np

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
os.chdir(HERE)

import synth  # noqa: E402

TPQ = 480

# Every finished song in the folder, in order, with the call that makes it (most songs: main(out); a few have a part).
SONGS = ["track_a", "track_b"] + [f"song_{c}" for c in "cdefghijklmnopqrstuvwxyz"] + [f"song_a{c}" for c in "abcdefghijklmnop"]


def _rage(mod):
    at = mod.rage_layout()[0]
    return mod.render((at, mod.T_CHANT2), 0, rage=mod.RAGE), (at, mod.T_CHANT2)


# The game's pieces that a song lays out in a way of its own (not the song as it plays from its top):
# name -> (module, what to call: returns the render and, for a passage, its (from beat, to beat)).
PIECES = {
    "song_aj-ult": ("song_aj", lambda m: (m.render(part="ult-in"), None)),  # Birdie's ult, "the crossing" (handoff.py's LEADS)
    "song_v-loom": ("song_v", lambda m: (m.render(loom=True), None)),  # the Hidden Boss's long stare (phase 2's start)
    "song_v-rage": ("song_v", _rage),  # his souring at the game's pace (phase 3's start), to the drop
}

# ---- what was played ----


class Take:
    """One Mix's notes: (kind, bus, beat, late_s, secs, peak, pitches or drum note, centroid)."""

    def __init__(self, mix):
        self.clock = Clock(mix)
        self.events = []
        self.levels = {}


TAKES: list[Take] = []
PENDING: list[float] = []
DRUM: list[int | None] = [None]
STEMS: list = []  # (notes in seconds, program, bank)

_orig = {}


def _take(mix) -> Take:
    t = mix.__dict__.get("_take")
    if t is None:  # (made at the Mix's first note: a Ride's or TempoMix's timing is all set by then)
        t = mix.__dict__["_take"] = Take(mix)
        TAKES.append(t)
    return t


def _hz(m):
    if DRUM[0] is None:
        PENDING.append(float(np.asarray(m, dtype=float).flat[0]))  # a slide's (an array of pitches) first note
    return 440.0 * 2 ** ((np.asarray(m, dtype=float) - 69) / 12) if np.ndim(m) else 440.0 * 2 ** ((m - 69) / 12)


def _struck(self, kind, m, cents=0.0):
    PENDING.append(float(m))
    return _orig["struck"](self, kind, m, cents)


def _drum(name, note):
    f = _orig[name]

    def run(self, *a, **kw):
        DRUM[0] = note
        try:
            return f(self, *a, **kw)
        finally:
            DRUM[0] = None

    return run


def _measure(x, sr):
    """(seconds it stays within 26 dB of its peak, its peak, where its sound sits: Hz)."""
    x = np.asarray(x, dtype=float)
    if x.ndim > 1:
        x = x.reshape(-1, x.shape[-1]).mean(axis=0) if x.shape[0] <= 2 else x.mean(axis=1)
    a = np.abs(x)
    peak = float(a.max()) if len(a) else 0.0
    if peak <= 0:
        return 0.0, 0.0, 0.0
    hop = max(1, int(sr * 0.005))
    blocks = a[: len(a) // hop * hop].reshape(-1, hop).max(axis=1) if len(a) >= hop else a
    on = np.nonzero(blocks >= peak * 0.05)[0]
    secs = (on[-1] + 1) * hop / sr if len(on) else len(a) / sr
    head = x[: int(min(len(x), 0.08 * sr))]
    spec = np.abs(np.fft.rfft(head * np.hanning(len(head)))) if len(head) > 8 else np.ones(2)
    f = np.fft.rfftfreq(len(head), 1 / sr) if len(head) > 8 else np.ones(2)
    centroid = float((spec * f).sum() / (spec.sum() + 1e-12))
    return secs, peak, centroid


SHAPES: dict = {}  # a made sound's start (its shape, whatever its level) -> its pitches


def _shape(x):
    """A sound's first 256 samples from where it starts, as a key that a louder or softer copy, or a shorter one, shares."""
    x = np.asarray(x, dtype=float)
    if x.ndim > 1:
        x = x[0] if x.shape[0] <= 2 else x[:, 0]
    head = np.abs(x[:4096])
    top = head.max() if len(head) else 0.0
    if top <= 0:
        return None
    i = int(np.argmax(head > 0.01 * top))
    return (len(x) - i > 256 and np.round(x[i : i + 256] / top * 40).astype(np.int16).tobytes()) or None


def _make_put(orig):
    def put(self, bus, beat, x, pan=0.0, *a, **kw):
        late = kw.get("late", a[0] if a else 0.0)
        pitches, drum = list(PENDING), DRUM[0]
        PENDING.clear()
        if drum is None and np.ndim(x) >= 1 and np.size(x) > 256:
            # A song that keeps a note once made (a dict of them) asks its pitch only the first time: the copies are
            # known by their shape.
            key = _shape(x)
            if pitches and key:
                SHAPES[key] = pitches
            elif key:
                pitches = list(SHAPES.get(key, ()))
        out = orig(self, bus, beat, x, pan, *a, **kw)
        if not getattr(self, "outside", lambda b: False)(beat) and np.ndim(x) >= 1 and np.size(x) >= self.sr * 0.004:
            secs, peak, centroid = _measure(x, self.sr)
            if peak > 0:
                _take(self).events.append((bus, float(beat), float(late), secs, peak, pitches, drum, centroid))
        return out

    return put


def _mixdown(self, levels=None, *a, **kw):
    _take(self).levels = dict(levels or {})
    return _orig["mixdown"](self, levels, *a, **kw)


def _stem(notes, program, secs, *a, bank=0, **kw):
    STEMS.append(([tuple(n) for n in notes], int(program), int(bank)))
    tail = kw.get("tail", 6.0)
    return np.zeros((2, int(round((secs + tail) * synth.SR))))


def watch():
    M = synth.Mix
    init = M.__init__

    def start(self, *a, **kw):
        init(self, *a, **kw)
        self.__dict__["_beat_s0"] = self.beat_s

    M.__init__ = start
    _orig.update(struck=M.struck, mixdown=M.mixdown, put=M.put)
    M.hz = staticmethod(_hz)
    M.struck = _struck
    M.mixdown = _mixdown
    for name, note in (("kick", 36), ("snare", 38), ("hat", 42), ("crash", 49)):
        _orig[name] = getattr(M, name)
        setattr(M, name, _drum(name, note))
    M.put = _make_put(M.put)
    synth.Ride.put = _make_put(synth.Ride.put)
    synth.write_wav = lambda *a, **kw: None
    try:
        import sampled

        sampled.stem = _stem
        sampled.off_pitch = lambda *a, **kw: 0.0
    except ImportError:
        pass


def watch_subclasses():
    """A song's own Mix (song_g's TempoMix) with its own put."""
    for cls in synth.Mix.__subclasses__():
        if cls is not synth.Ride and "put" in cls.__dict__ and not getattr(cls.put, "_watched", False):
            cls.put = _make_put(cls.put)
            cls.put._watched = True


# ---- the song's clock ----


class Clock:
    """Beats <-> heard seconds, and how many beats the loop is: a copy of a Mix's timing (only that, so the Mix and its
    audio can go once the song is done with it)."""

    def __init__(self, mix):
        self.secs = mix.N / mix.sr
        self.offset_s, self.beat_s = mix.offset_s, mix.__dict__.get("_beat_s0", mix.beat_s)
        self.ride = isinstance(mix, synth.Ride)
        if self.ride:
            self.grid, self.tapes, self.heards = mix.grid, mix.tape, mix.heard
            self.secs = float(mix.heard[-1])
        elif hasattr(mix, "grid") and hasattr(mix, "times"):  # song_g's TempoMix: heard as made
            self.grid, self.tapes, self.heards = mix.grid, mix.times, mix.times
        else:
            self.grid = None
        self.beats = float(self.grid[-1]) if self.grid is not None else round(self.secs / self.beat_s, 6)

    def tape(self, beat):
        if self.grid is None:
            return self.offset_s + beat * self.beat_s
        return float(np.interp(beat, self.grid, self.tapes))

    def heard(self, tape_s):
        return float(np.interp(tape_s, self.tapes, self.heards)) if self.grid is not None else tape_s

    def beat_at(self, heard_s):
        """The beat heard at a time (in the loop)."""
        heard_s %= self.secs
        if self.grid is None:
            return (heard_s - self.offset_s) / self.beat_s % self.beats
        return float(np.interp(heard_s, self.heards, self.grid))

    def when(self, beat):
        """Heard seconds of a beat."""
        return self.heard(self.tape(beat))

    def speed(self, beat):
        """How much faster than it was made a Ride's tape runs here (1 for any other Mix)."""
        step = 1 / 192
        return (self.tape(beat + step) - self.tape(beat)) / max(1e-12, self.when(beat + step) - self.when(beat))

    def tempos(self):
        """[(beat, microseconds a beat)] at each beat where it changes."""
        out, last = [], None
        for b in range(int(np.ceil(self.beats))):
            us = int(round((self.when(min(b + 1, self.beats)) - self.when(b)) / max(1e-9, min(1, self.beats - b)) * 1e6))
            if us != last:
                out.append((b, us))
                last = us
        return out


# ---- General MIDI ----

PROGRAMS = [  # (a bus name's word, GM program 0-127)
    ("piano", 0), ("felt", 0), ("keys", 4), ("tines", 4), ("harpsi", 6), ("box", 10), ("music", 10), ("celest", 8),
    ("glock", 9), ("sparkle", 9), ("stars", 9), ("vibe", 11), ("marimba", 12), ("thumb", 108), ("kalimba", 108), ("xylo", 13),
    ("wood", 13), ("bell", 14), ("chime", 14), ("ding", 14), ("ice", 14), ("ring", 14), ("dulc", 15), ("organ", 19),
    ("calliope", 20), ("reed", 21), ("accord", 21), ("harmonica", 22), ("gtr", 25), ("guitar", 25), ("strum", 25), ("twang", 25),
    ("banjo", 105), ("koto", 107), ("pluck", 45), ("pizz", 45), ("harp", 46), ("bass", 38), ("sub", 38), ("low", 38),
    ("dub", 38), ("violin", 40), ("viola", 41), ("fiddle", 40), ("cello", 42), ("strings", 48), ("held", 49), ("pad", 89), ("choir", 52),
    ("voice", 53), ("ghost", 53), ("hum", 53), ("talk", 85), ("brass", 61), ("horn", 60), ("stab", 61), ("trumpet", 56),
    ("timp", 47), ("clarinet", 71), ("oboe", 68), ("flute", 73), ("pipe", 73), ("whistle", 78), ("ocarina", 79),
    ("oud", 24), ("qanun", 15), ("ney", 77), ("peal", 14), ("logs", 13), ("square", 80), ("chip", 80), ("arp", 80), ("saw", 81), ("lead", 81), ("grit", 81), ("drive", 30), ("acid", 87),
    ("wobble", 87), ("trance", 81), ("octo", 81), ("synth", 81), ("drone", 95), ("dark", 95), ("night", 95), ("wind", 92),
    ("wah", 87), ("nasal", 84), ("tune", 81), ("solo", 81), ("line", 81), ("hand", 115), ("toms", 117), ("loco", 81),
]
DRUM_BUSES = re.compile(r"drum|kick|snare|hat|tom|crash|perc|riq|clock|tick|taps|hit|chk|kit|shak|block|chop|pop|steps|hooves|thump|clap")


def program_for(bus: str) -> int:
    for word, prog in sorted(PROGRAMS, key=lambda wp: -len(wp[0])):  # the longest word first ("strings" before "ring")
        if word in bus:
            return prog
    return 81


def drum_for(secs, centroid, effects: bool) -> int:
    """The General MIDI drum nearest a sound with no pitch."""
    if effects:
        return 35 if centroid < 250 else 77 if centroid < 1500 else 76 if secs < 0.25 else 81 if centroid > 4000 else 54
    if centroid < 180:
        return 36
    if secs > 0.6 and centroid > 2500:
        return 49
    if centroid < 1800:
        return 38 if secs > 0.07 else 37
    return 46 if secs > 0.18 else 70 if centroid < 5000 and secs > 0.08 else 42


# ---- the file ----


def var(n: int) -> bytes:
    out = [n & 0x7F]
    n >>= 7
    while n:
        out.append((n & 0x7F) | 0x80)
        n >>= 7
    return bytes(reversed(out))


def chunk(events, end_tick) -> bytes:
    """(tick, order, bytes) -> an MTrk."""
    data, now = bytearray(), 0
    for tick, _, raw in sorted(events, key=lambda e: (e[0], e[1])):
        data += var(tick - now) + raw
        now = tick
    data += var(max(0, end_tick - now)) + b"\xff\x2f\x00"
    return b"MTrk" + len(data).to_bytes(4, "big") + bytes(data)


def meta(kind: int, text: str) -> bytes:
    raw = text.encode()
    return bytes([0xFF, kind]) + var(len(raw)) + raw


def notes_of(take: Take, clock: Clock):
    """{(track name, drums?): [(beat, beats, note, loudness)]}."""
    parts: dict = {}
    for bus, beat, late, secs, peak, pitches, drum, centroid in take.events:
        level = take.levels.get(bus, 1.0)
        loud = peak * level
        start = clock.beat_at(clock.heard(clock.tape(beat) + late))
        rate = max(1e-6, clock.when(beat + 0.25) - clock.when(beat)) / 0.25  # heard seconds a beat, here
        heard = secs / clock.speed(beat)  # a Ride's tape runs `speed` times as fast as it was made
        beats = heard / rate
        drums = drum is not None or not pitches
        if not drums and DRUM_BUSES.search(bus):  # a tuned drum on the kit's bus (a song's own kick or tom): the drum nearest its pitch
            m = min(pitches)
            drum, drums = (36 if m < 45 else 41 if m < 52 else 45 if m < 57 else 47 if m < 62 else 48 if m < 67 else 50), True
        if drums:
            effects = drum is None and not DRUM_BUSES.search(bus)
            note = drum if drum is not None else drum_for(secs, centroid, effects)
            key = (f"{bus} (sound effects)" if effects else bus, True)
            parts.setdefault(key, []).append((start, 0.25, note, loud))
        else:
            for m in sorted({int(round(p)) for p in pitches if 0 <= round(p) <= 127}):
                parts.setdefault((bus, False), []).append((start, max(beats, 1 / 16), m, loud))
    return parts


def stems_as_notes(clock: Clock):
    parts = {}
    for notes, program, bank in STEMS:
        name = {14: "bell", 40: "violin", 44: "tremolo strings", 47: "timpani", 48: "strings", 49: "slow strings", 52: "choir",
                53: "voice ooh", 68: "oboe", 73: "flute", 85: "voice", 19: "organ", 42: "cello"}.get(program, f"program {program}")
        key = (f"{name} (sound bank)", False)
        for start, length, m, loud in notes:
            b = clock.beat_at(start)
            beats = (clock.beat_at(start + length) - b) % clock.beats or length / (clock.when(1) - clock.when(0))
            parts.setdefault(key, []).append((b, beats, int(m), float(loud) / 127, program))
    return parts


def write(path: str, title: str, take: Take, clock: Clock, span=None) -> dict:
    parts = notes_of(take, clock)
    sampled = stems_as_notes(clock) if STEMS else {}
    first_beat = 0.0
    if span:  # a passage: its notes only, from its first beat
        first_beat = span[0]
        for group in (parts, sampled):
            for k in list(group):
                group[k] = [(n[0] - span[0],) + tuple(n[1:]) for n in group[k] if span[0] - 1e-6 <= n[0] < span[1]]
                if not group[k]:
                    del group[k]
    end = int(round(((span[1] - span[0]) if span else clock.beats) * TPQ))
    louds = [n[3] for k, v in parts.items() for n in v if not k[1]]
    ref = float(np.percentile(louds, 97)) if louds else 1.0
    drum_louds = [n[3] for k, v in parts.items() for n in v if k[1]]
    dref = float(np.percentile(drum_louds, 97)) if drum_louds else 1.0
    first = [(0, 0, meta(0x03, title)), (0, 1, meta(0x01, "Made from the song's own notes by scripts/reel/music/sheets/all_midi.py"))]
    tempos = clock.tempos()
    if span:
        tempos = [(0, max([t for t in tempos if t[0] <= first_beat] or tempos[:1])[1])] + [(b - first_beat, us) for b, us in tempos if first_beat < b < span[1]]
    first += [(int(round(b * TPQ)), 2, b"\xff\x51\x03" + us.to_bytes(3, "big")) for b, us in tempos]
    first.append((0, 3, b"\xff\x58\x04\x04\x02\x18\x08"))
    tracks = [chunk(first, end)]
    channels = [c for c in range(16) if c != 9]
    summary = {"notes": 0, "drums": 0, "tracks": []}
    order = sorted(parts.items(), key=lambda kv: (kv[0][1], -len(kv[1]), kv[0][0]))
    i = 0
    for (name, drums), played in order + sorted(sampled.items()):
        ev = [(0, 0, meta(0x03, name))]
        if drums:
            ch, prog = 9, None
        else:
            ch = channels[i % len(channels)]
            i += 1
            prog = played[0][4] if len(played[0]) > 4 else program_for(name)
            ev.append((0, 1, bytes([0xC0 | ch, prog])))
        r = dref if drums else ref
        for b, d, m, loud, *_ in played:
            vel = int(np.clip(round(127 * (loud / r) ** 0.5 if len(_) == 0 else 127 * loud), 12, 127))
            on = int(round(b * TPQ)) % end
            off = on + max(1, int(round(d * TPQ)))
            ev.append((on, 5, bytes([0x90 | ch, m, vel])))
            ev.append((off, 3, bytes([0x80 | ch, m, 0])))
        tracks.append(chunk(ev, end))
        summary["drums" if drums else "notes"] += len(played)
        summary["tracks"].append(f"{name}: {len(played)}" + (" (ch 10)" if drums else f" (GM {prog})"))
    with open(path, "wb") as f:
        f.write(b"MThd" + (6).to_bytes(4, "big") + (1).to_bytes(2, "big") + len(tracks).to_bytes(2, "big") + TPQ.to_bytes(2, "big"))
        f.write(b"".join(tracks))
    summary["beats"], summary["secs"] = clock.beats, clock.secs
    return summary


def export(name: str, out_dir: str) -> dict:
    TAKES.clear(), PENDING.clear(), STEMS.clear(), SHAPES.clear()
    song, call = PIECES.get(name, (name, None))
    mod = importlib.import_module(song)
    watch_subclasses()
    span = None
    if call:
        span = call(mod)[1]
    else:
        mod.main(os.devnull)
    take = max(TAKES, key=lambda t: len(t.events))
    clock = take.clock
    doc = (mod.__doc__ or song).strip().splitlines()[0] + (f" ({name})" if call else "")
    path = os.path.join(out_dir, f"{name}.mid")
    s = write(path, doc[:160], take, clock, span)
    s["file"] = os.path.basename(path)
    return s


def main(out_dir: str, songs: list) -> None:
    os.makedirs(out_dir, exist_ok=True)
    out_dir = os.path.abspath(out_dir)
    watch()
    failed = []
    for song in songs or SONGS + list(PIECES):
        try:
            s = export(song, out_dir)
            print(f"{song}: {s['notes']} notes, {s['drums']} drum and effect hits, {s['beats']:g} beats, {s['secs']:.2f} s; " + "; ".join(s["tracks"]), flush=True)
        except Exception:
            failed.append(song)
            print(f"{song}: FAILED\n{traceback.format_exc()}", flush=True)
    if failed:
        print("failed:", " ".join(failed))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
