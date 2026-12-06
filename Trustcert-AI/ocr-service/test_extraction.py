import unittest
from normalization import (
    normalize_whitespace,
    normalize_roll_number,
    normalize_roll_canonical,
    normalize_name,
    normalize_marks,
    normalize_date,
)
from extract import structure_data

class TestOcrExtractionAndNormalization(unittest.TestCase):

    def test_normalization_helpers(self):
        # Roll number normalization & canonical
        self.assertEqual(normalize_roll_number("  cs-2023 / 001  "), "CS-2023/001")
        self.assertEqual(normalize_roll_canonical("CS-2023/O01"), "C5-2023/001") # O -> 0, S -> 5
        self.assertEqual(normalize_roll_canonical("IT-I01"), "1T-101") # I -> 1

        # Name normalization
        self.assertEqual(normalize_name("Mr. Rahul Sharma, Jr."), "rahul sharma jr")
        self.assertEqual(normalize_name("Dr. Priya Sen"), "priya sen")

        # Marks normalization
        self.assertEqual(normalize_marks("85 %"), "85")
        self.assertEqual(normalize_marks("92.50%"), "92.5")
        self.assertEqual(normalize_marks("8.9 CGPA"), "8.9")
        self.assertEqual(normalize_marks("Grade A"), None)

        # Date normalization
        self.assertEqual(normalize_date("15/06/2023"), "2023-06-15")
        self.assertEqual(normalize_date("15-06-2023"), "2023-06-15")
        self.assertEqual(normalize_date("2023/06/15"), "2023-06-15")

    def test_sample_ocr_text_variants(self):
        # Variant 1: Standard Indian University Marksheet
        v1 = """
        DELHI TECHNOLOGICAL UNIVERSITY
        STATEMENT OF GRADES
        Enrollment No: DTU/2020/4582
        Name of Student: Priya Sharma
        Marks Obtained: 88.50 %
        Date of Issue: 12/07/2024
        """
        d1 = structure_data(v1)
        self.assertEqual(d1["rollNumber"], "DTU/2020/4582")
        self.assertEqual(d1["studentName"], "Priya Sharma")
        self.assertEqual(d1["fields"]["marks"]["normalized"], "88.5")
        self.assertIn("DELHI TECHNOLOGICAL UNIVERSITY", d1["institutionName"].upper())

        # Variant 2: Seat No / PRN format with College header
        v2 = """
        ST. XAVIER'S COLLEGE OF ENGINEERING
        Seat No. : EX-99201
        Candidate Name : Rohan Paul
        Percentage : 76%
        Date : 20/05/2023
        """
        d2 = structure_data(v2)
        self.assertEqual(d2["rollNumber"], "EX-99201")
        self.assertEqual(d2["studentName"], "Rohan Paul")
        self.assertEqual(d2["fields"]["marks"]["normalized"], "76")

        # Variant 3: Conferred upon / Convocation degree
        v3 = """
        INDIAN INSTITUTE OF TECHNOLOGY BOMBAY
        This is to certify that
        conferred upon Aarav Patel
        Roll Number: 190050012
        CGPA: 9.14
        Dated: 15/08/2023
        """
        d3 = structure_data(v3)
        self.assertEqual(d3["rollNumber"], "190050012")
        self.assertIn("Aarav Patel", d3["studentName"])
        self.assertEqual(d3["fields"]["marks"]["normalized"], "9.14")

        # Variant 4: Reg. No and noisy punctuation
        v4 = """
        VELLORE INSTITUTE OF TECHNOLOGY
        Reg. No: 20BCE1042
        Student Name: Ananya Iyer
        Total Marks: 92 %
        Issued On: 10-06-2024
        """
        d4 = structure_data(v4)
        self.assertEqual(d4["rollNumber"], "20BCE1042")
        self.assertEqual(d4["studentName"], "Ananya Iyer")
        self.assertEqual(d4["fields"]["marks"]["normalized"], "92")

        # Variant 5: Hindi institution synonym (Vidyalaya) & PRN
        v5 = """
        KENDRIYA VIDYALAYA SANGATHAN
        PRN: KV-2022-8812
        Candidate: Sunita Rao
        Marks: 82%
        Date: 05/04/2022
        """
        d5 = structure_data(v5)
        self.assertEqual(d5["rollNumber"], "KV-2022-8812")
        self.assertEqual(d5["studentName"], "Sunita Rao")

        # Variant 6: Fuzzy typo in label (e.g. "Rol No", "Mraks")
        v6 = """
        NATIONAL INSTITUTE OF TECHNOLOGY
        Rol No : NITK/CS/104
        Name : Devendra Singh
        Mraks : 85%
        Date of Issue : 30/06/2023
        """
        d6 = structure_data(v6)
        self.assertEqual(d6["rollNumber"], "NITK/CS/104")
        self.assertEqual(d6["studentName"], "Devendra Singh")
        self.assertEqual(d6["fields"]["marks"]["normalized"], "85")

        # Variant 7: Multi-line value (label on one line, value on next)
        v7 = """
        SYMBIOSIS INTERNATIONAL UNIVERSITY
        Registration Number
        SIU-882910
        Name of Candidate
        Kavita Nair
        Marks
        89%
        Date
        14/05/2023
        """
        d7 = structure_data(v7)
        self.assertEqual(d7["rollNumber"], "SIU-882910")
        self.assertEqual(d7["studentName"], "Kavita Nair")

        # Variant 8: Institution has no label, header only
        v8 = """
        ANNA UNIVERSITY CHENNAI
        GRADE SHEET
        Hall Ticket No: AU-44102
        Student Name: S. Karthik
        CGPA: 8.75
        Date of Issue: 22/07/2023
        """
        d8 = structure_data(v8)
        self.assertEqual(d8["rollNumber"], "AU-44102")
        self.assertEqual(d8["fields"]["institutionName"]["value"], "ANNA UNIVERSITY CHENNAI")

if __name__ == "__main__":
    unittest.main()
