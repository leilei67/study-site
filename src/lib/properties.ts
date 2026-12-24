// Short statements keyed to Lozanovski, A Beautiful Journey Through Olympiad Geometry, v1.4.
const statements: Record<string, string> = {
  "2.1": "A transversal cuts two parallel lines in equal corresponding angles, equal alternate angles and supplementary same-side interior angles. Any one of these conditions also proves the lines parallel.",
  "2.2": "The three interior angles of a triangle sum to 180°.",
  "2.3": "An exterior angle of a triangle equals the sum of the two nonadjacent interior angles.",
  "2.4": "The interior angles of a simple polygon with n sides sum to (n − 2) × 180°.",
  "2.5": "The exterior angles of a convex polygon, one at each vertex, sum to 360°.",
  "2.6": "Two sides of a triangle are equal if and only if the angles opposite them are equal.",
  "2.7": "Each angle of an equilateral triangle measures 60°.",
  "2.8": "In a triangle, the longer of two sides lies opposite the larger angle.",
  "2.9": "In a triangle, the larger of two angles lies opposite the longer side.",
  "2.10": "Any two side lengths of a triangle add up to more than the third.",
  "2.11": "Every point on the perpendicular bisector of a segment is equally far from its endpoints.",
  "2.12": "Every point on an angle bisector has equal perpendicular distances to the two sides of the angle.",
  "2.13": "Reflecting both endpoints of a segment through a point preserves its length and gives a parallel segment, possibly on the same line.",
  "2.14": "If P′ is the reflection of P across line AB, triangles PAB and P′AB are congruent.",
  "2.15": "Opposite sides of a parallelogram have equal lengths.",
  "2.16": "The diagonals of a parallelogram bisect each other.",
  "2.17": "A quadrilateral with both pairs of opposite sides equal in length is a parallelogram.",
  "2.18": "A quadrilateral whose diagonals bisect each other is a parallelogram.",
  "2.19": "A quadrilateral is a parallelogram if one pair of opposite sides is both equal in length and parallel.",
  "2.20": "The segment joining the midpoints of two sides of a triangle is parallel to the third side and half as long.",
  "2.21": "If M is the midpoint of AB in triangle ABC, then ∠ACB = 90° if and only if MA = MB = MC.",
  "3.1": "Triangles with equal bases and equal heights have equal areas. For a common base AB and distinct vertices C and D on the same side of AB, the areas are equal if and only if CD is parallel to AB.",
  "3.2": "If P lies between A and B and Q is off line AB, triangles APQ and BPQ share an altitude. Their areas satisfy [APQ] / [BPQ] = AP / PB.",
  "3.3": "In triangle OAB, let C and D lie inside segments OA and OB respectively. Then CD is parallel to AB if and only if OC / CA = OD / DB.",
  "4.1": "In triangle ABC, right-angled at C, let D be the foot of the altitude to AB. Then CD² = AD · DB, AC² = AD · AB and BC² = DB · AB.",
  "4.2": "If triangle ABC is right-angled at C, then AB² = AC² + BC².",
  "4.3": "Intersecting lines AB and CD are perpendicular if and only if CA² − CB² = DA² − DB².",
  "4.4": "If the internal bisector of angle A meets side BC at D, then BD / DC = AB / AC.",
  "4.5": "If the external bisector of angle A meets line BC at D, then BD / DC = AB / AC using unsigned lengths.",
};

const numbers = Object.keys(statements);

// Skip existing links, code, markup and LaTeX. Bare numbers must fill a whole parenthesis.
const reference = /<(a|button|code|pre)\b[^>]*>[\s\S]*?<\/\1>|<[^>]+>|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|(\bPropert(?:y|ies)\s+|(?<=\())(\d+\.\d+(?:(?:,\s*|\/|[-–]| or | and )\d+\.\d+)*)(?!\w|\.\d)/gi;

function citationKeys(citation: string) {
  const keys: string[] = [];
  for (const part of citation.split(/,\s*|\/| or | and /i)) {
    const [first, last = first, unexpected] = part.split(/[-–]/);
    const start = numbers.indexOf(first), end = numbers.indexOf(last);
    if (unexpected || start < 0 || end < start) return [];
    keys.push(...numbers.slice(start, end + 1));
  }
  return keys;
}

export function linkProperties(html: string, book: string, prefix: string) {
  const popovers: { id: string; label: string; entries: [string, string][] }[] = [];
  if (book === "A Beautiful Journey Through Olympiad Geometry") {
    html = html.replace(reference, (label, _tag, marker, citation, offset) => {
      if (!citation || (!marker && html[offset + label.length] !== ")")) return label;
      const keys = citationKeys(citation);
      if (!keys.length) return label;
      const id = prefix + "-" + popovers.length;
      popovers.push({ id, label, entries: keys.map((key) => [key, statements[key]]) });
      return `<button type="button" class="property-ref" popovertarget="${id}">${label}</button>`;
    });
  }
  return { html, popovers };
}
