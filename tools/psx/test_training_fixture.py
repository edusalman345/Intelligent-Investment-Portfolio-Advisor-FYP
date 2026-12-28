import unittest

from training_fixture import OUTPUT, generate


class TrainingFixtureTest(unittest.TestCase):
    def test_only_generated_and_validated_series_reach_training(self):
        self.assertEqual(OUTPUT.read_text(encoding="utf-8"), generate())
