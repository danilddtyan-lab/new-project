"""Draw simplified race contours from checked, local copies of the source tracks."""
import argparse
import json
from math import cos, hypot, radians
from pathlib import Path
import xml.etree.ElementTree as ET

OUTPUT = Path(__file__).resolve().parents[1] / "assets" / "ui"


def read_silk_road(path):
    route = json.loads(path.read_text(encoding="utf-8"))
    if route["id"] != 53318000 or route["name"] != "Silk Road Mountain Race 2026":
        raise ValueError("Expected the official 2026 Silk Road Mountain Race route")
    return [[(point["y"], point["x"]) for point in route["track_points"]]]


def read_orto_sai(path):
    root = ET.parse(path)
    if root.findtext(".//{*}trk/{*}name") != "Tour de Ortosai 2026: lap 2.0":
        raise ValueError("Expected the published Tour de Ortosai 2026 lap 2.0")
    return [
        [(float(point.attrib["lat"]), float(point.attrib["lon"]))
         for point in segment.findall("{*}trkpt")]
        for segment in root.findall(".//{*}trkseg")
    ]


def simplify(points, tolerance):
    """Keep the shape while dropping detail below the output resolution."""
    keep = {0, len(points) - 1}
    ranges = [(0, len(points) - 1)]
    while ranges:
        start, end = ranges.pop()
        ax, ay = points[start]
        vx, vy = points[end][0] - ax, points[end][1] - ay
        squared_length = vx * vx + vy * vy
        furthest, distance = start, tolerance
        for index in range(start + 1, end):
            x, y = points[index]
            x, y = x - ax, y - ay
            ratio = (x * vx + y * vy) / squared_length if squared_length else 0
            ratio = min(1, max(0, ratio))
            deviation = hypot(x - ratio * vx, y - ratio * vy)
            if deviation > distance:
                furthest, distance = index, deviation
        if furthest != start:
            keep.add(furthest)
            ranges.extend(((start, furthest), (furthest, end)))
    return [points[index] for index in sorted(keep)]


def contours(segments, width, height, tolerance):
    segments = [segment for segment in segments if len(segment) > 1]
    if not segments:
        raise ValueError("No line segments in the source track")
    latitude = [lat for segment in segments for lat, _ in segment]
    longitude_scale = cos(radians((min(latitude) + max(latitude)) / 2))
    projected = [[(lon * longitude_scale, -lat) for lat, lon in segment] for segment in segments]
    all_points = [point for segment in projected for point in segment]
    xs, ys = zip(*all_points)
    left, top = min(xs), min(ys)
    span_x, span_y = max(xs) - left, max(ys) - top
    if not (span_x or span_y):
        raise ValueError("Source track has only one location")
    scale = 1 / max(span_x / (width - 16), span_y / (height - 16))
    inset_x, inset_y = (width - span_x * scale) / 2, (height - span_y * scale) / 2
    paths = []
    for segment in projected:
        scaled = [((x - left) * scale + inset_x, (y - top) * scale + inset_y) for x, y in segment]
        points = simplify(scaled, tolerance)
        paths.append("M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in points))
    return paths


def draw(segments, width, height, tolerance):
    paths = "\n".join(
        f'    <path vector-effect="non-scaling-stroke" d="{path}"/>'
        for path in contours(segments, width, height, tolerance)
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}">\n'
        '  <g fill="none" stroke="#000" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">\n'
        f'{paths}\n  </g>\n</svg>\n'
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("silk_road_json", type=Path)
    parser.add_argument("orto_sai_gpx", type=Path)
    inputs = parser.parse_args()
    art = {
        "silk-road-2026.svg": draw(read_silk_road(inputs.silk_road_json), 600, 315, 1.05),
        "orto-sai-2026.svg": draw(read_orto_sai(inputs.orto_sai_gpx), 260, 260, 0.8),
    }
    for filename, markup in art.items():
        (OUTPUT / filename).write_text(markup, encoding="utf-8")


if __name__ == "__main__":
    main()
