from app import app, db, Patient, Doctor, Appointment

def view_data():
    with app.app_context():
        print("-" * 50)
        print("DOCTORS:")
        doctors = Doctor.query.all()
        for d in doctors:
            print(f"ID: {d.id} | Name: {d.name} | Spec: {d.specialization}")
            
        print("-" * 50)
        print("PATIENTS:")
        patients = Patient.query.all()
        if not patients:
            print("No patients found.")
        for p in patients:
            print(f"ID: {p.id} | Name: {p.name} | Email: {p.email}")
            
        print("-" * 50)
        print("APPOINTMENTS:")
        appointments = Appointment.query.all()
        if not appointments:
            print("No appointments found.")
        for a in appointments:
            print(f"OP: {a.op_number} | Doctor: {a.doctor.name} | Patient: {a.patient.name} | Problem: {a.problem}")
        print("-" * 50)

if __name__ == "__main__":
    view_data()
