from pathlib import Path
import sys
import unittest

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from build_cycling_routes import clip, covered, features


class CyclingRoutes(unittest.TestCase):
    def test_radius_clip(self):
        parts=list(clip([[74.57,42.87],[74.57,43.8],[74.57,46.2]]))
        self.assertEqual(len(parts),1)
        self.assertLess(parts[0][-1][1],46.2)
        self.assertTrue(all(covered(p) or covered((p[0],p[1]-.00002)) for p in parts[0]))

    def test_relation_keeps_disconnected_ways(self):
        data={40:({'type':'route','route':'mtb','name':'Example'},[
            [[74.56,42.77],[74.56,42.76]],[[74.61,42.74],[74.62,42.75]]])}
        record=list(features(data))[0]
        self.assertEqual(record['properties']['osm_id'],40)
        self.assertEqual(record['geometry']['type'],'MultiLineString')
        self.assertEqual(len(record['geometry']['coordinates']),2)

    def test_hiking_and_proposed_bicycle_are_not_published(self):
        paths=[[[74.56,42.77],[74.56,42.76]]]
        data={1:({'type':'route','route':'hiking'},paths),
              2:({'type':'route','route':'bicycle','state':'proposed'},paths)}
        self.assertEqual(list(features(data)),[])


if __name__=='__main__':unittest.main()
