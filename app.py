from flask import Flask, render_template, request, jsonify, session, redirect, url_for, flash
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime
import random
import string
import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'jaap_clinic_secret_key_2026')
# Database configuration — uses Render PostgreSQL in production, MySQL locally
database_url = os.environ.get('DATABASE_URL', 'mysql+pymysql://root:root@localhost/clinic_db')
# Render uses postgres:// but SQLAlchemy needs postgresql://
if database_url.startswith('postgres://'):
    database_url = database_url.replace('postgres://', 'postgresql://', 1)
app.config['SQLALCHEMY_DATABASE_URI'] = database_url
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Email Configuration
app.config['SMTP_SERVER'] = 'smtp.gmail.com'
app.config['SMTP_PORT'] = 587
app.config['SENDER_EMAIL'] = os.environ.get('SENDER_EMAIL')
app.config['SENDER_PASSWORD'] = os.environ.get('SENDER_PASSWORD')

db = SQLAlchemy(app)

# ─── Database Models ───────────────────────────────────────────

class Doctor(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    specialization = db.Column(db.String(100), nullable=False)
    phone = db.Column(db.String(20), default='')
    experience_years = db.Column(db.Integer, default=0)
    is_active = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'specialization': self.specialization,
            'phone': self.phone,
            'experience_years': self.experience_years,
            'is_active': self.is_active
        }

class Patient(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    age = db.Column(db.Integer, nullable=False)
    phone = db.Column(db.String(20), nullable=False)
    email = db.Column(db.String(100))
    address = db.Column(db.String(200))
    password_hash = db.Column(db.String(256))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def set_password(self, password):
        self.password_hash = generate_password_hash(password)
    
    def check_password(self, password):
        # Support legacy plain-text passwords during migration
        if self.password_hash and self.password_hash.startswith(('pbkdf2:', 'scrypt:')):
            return check_password_hash(self.password_hash, password)
        # Legacy plain-text fallback
        return self.password_hash == password

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'age': self.age,
            'phone': self.phone,
            'email': self.email,
            'address': self.address,
            'created_at': self.created_at.strftime('%Y-%m-%d') if self.created_at else ''
        }

class Appointment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    op_number = db.Column(db.String(20), unique=True, nullable=False)
    doctor_id = db.Column(db.Integer, db.ForeignKey('doctor.id'), nullable=False)
    patient_id = db.Column(db.Integer, db.ForeignKey('patient.id'), nullable=False)
    date_created = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.String(20), default='Pending')  # Pending, Completed, Cancelled
    problem = db.Column(db.String(500))

    doctor = db.relationship('Doctor', backref=db.backref('appointments', lazy=True))
    patient = db.relationship('Patient', backref=db.backref('appointments', lazy=True))

    def to_dict(self):
        return {
            'id': self.id,
            'op_number': self.op_number,
            'doctor_name': self.doctor.name,
            'specialization': self.doctor.specialization,
            'patient_name': self.patient.name,
            'patient_phone': self.patient.phone,
            'date_created': self.date_created.strftime('%Y-%m-%d %H:%M:%S'),
            'status': self.status,
            'problem': self.problem or ''
        }

# ─── Helpers ───────────────────────────────────────────────────

def generate_op_number():
    date_str = datetime.now().strftime('%Y%m%d')
    random_str = ''.join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"OP-{date_str}-{random_str}"

def send_email(to_email, subject, body):
    sender_email = app.config['SENDER_EMAIL']
    sender_password = app.config['SENDER_PASSWORD']
    
    if not sender_email or not sender_password or sender_email == 'mock':
        print("\n" + "="*50)
        print(f" [MOCK EMAIL] To: {to_email}")
        print(f" Subject: {subject}")
        print(f" Body:\n{body}")
        print("="*50 + "\n")
        return True

    try:
        msg = MIMEMultipart()
        msg['From'] = sender_email
        msg['To'] = to_email
        msg['Subject'] = subject
        msg.attach(MIMEText(body, 'plain'))

        server = smtplib.SMTP(app.config['SMTP_SERVER'], app.config['SMTP_PORT'])
        server.starttls()
        server.login(sender_email, sender_password)
        server.sendmail(sender_email, to_email, msg.as_string())
        server.quit()
        return True
    except Exception as e:
        print(f"Failed to send email: {e}")
        return False

# ─── Page Routes ───────────────────────────────────────────────

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        user_type = request.form.get('user_type')
        
        if user_type == 'admin':
            password = request.form.get('admin_password')
            if password == '123':
                session['user_id'] = 'admin'
                session['is_admin'] = True
                return redirect(url_for('admin'))
            else:
                flash("Invalid Admin Password")
        
        elif user_type == 'user':
            email = request.form.get('email')
            password = request.form.get('password')
            user = Patient.query.filter_by(email=email).first()
            if user and user.check_password(password):
                session['user_id'] = user.id
                session['is_admin'] = False
                session['user_name'] = user.name
                session['user_email'] = user.email
                return redirect(url_for('dashboard'))
            else:
                flash("Invalid Email or Password")
                
    return render_template('login.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        name = request.form.get('name')
        age = request.form.get('age')
        phone = request.form.get('phone')
        email = request.form.get('email')
        address = request.form.get('address')
        password = request.form.get('password')
        
        if Patient.query.filter_by(email=email).first():
            flash("Email already registered")
            return redirect(url_for('register'))
            
        new_patient = Patient(
            name=name, age=age, phone=phone, email=email, address=address
        )
        new_patient.set_password(password)
        db.session.add(new_patient)
        db.session.commit()
        
        flash("Registration successful! Please login.")
        return redirect(url_for('login'))
        
    return render_template('register.html')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('home'))

@app.route('/dashboard')
def dashboard():
    if 'user_id' not in session or session.get('is_admin'):
        return redirect(url_for('login'))
    return render_template('dashboard.html', 
                         current_user_name=session.get('user_name'),
                         current_user_email=session.get('user_email'))

@app.route('/admin')
def admin():
    if not session.get('is_admin'):
        return redirect(url_for('login'))
    return render_template('admin.html')

# ─── Public API ────────────────────────────────────────────────

@app.route('/api/doctors', methods=['GET'])
def get_doctors():
    doctors = Doctor.query.filter_by(is_active=True).all()
    return jsonify([d.to_dict() for d in doctors])

@app.route('/api/book', methods=['POST'])
def book_appointment():
    data = request.json
    if not data:
        return jsonify({'error': 'No data provided'}), 400
        
    try:
        patient_id = None
        if 'user_id' in session and not session.get('is_admin'):
            patient_id = session['user_id']
            patient = Patient.query.get(patient_id)
            if patient:
                patient.phone = data.get('phone', patient.phone)
                patient.age = data.get('age', patient.age)
                patient.address = data.get('address', patient.address)
                db.session.commit()
        
        if not patient_id:
            patient = Patient.query.filter_by(phone=data.get('phone')).first()
            if not patient:
                patient = Patient(
                    name=data.get('name'),
                    age=data.get('age'),
                    phone=data.get('phone'),
                    email=data.get('email', ''),
                    address=data.get('address', '')
                )
                db.session.add(patient)
                db.session.commit()
            patient_id = patient.id
        
        op_number = generate_op_number()
        new_appointment = Appointment(
            op_number=op_number,
            doctor_id=data.get('doctor_id'),
            patient_id=patient_id,
            problem=data.get('problem', '')
        )
        
        db.session.add(new_appointment)
        db.session.commit()
        
        if data.get('email'):
            doc = Doctor.query.get(data.get('doctor_id'))
            doc_name = doc.name if doc else 'Unknown'
            subject = f"Appointment Confirmed - {op_number}"
            body = f"""Dear {data.get('name')},

Your appointment has been successfully booked.

OP Number: {op_number}
Doctor: {doc_name}
Date: {datetime.now().strftime('%Y-%m-%d')}

Please show this OP Number at the reception.

Thank you,
J.A.A.P Clinic
"""
            send_email(data.get('email'), subject, body)
        
        return jsonify({
            'message': 'Appointment booked successfully!',
            'op_number': op_number
        }), 201
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500

# ─── User API ──────────────────────────────────────────────────

@app.route('/api/user/appointments', methods=['GET'])
def get_user_appointments():
    if 'user_id' not in session or session.get('is_admin'):
        return jsonify({'error': 'Unauthorized'}), 401
    
    appointments = Appointment.query.filter_by(patient_id=session['user_id'])\
                   .order_by(Appointment.date_created.desc()).all()
    return jsonify([a.to_dict() for a in appointments])

# ─── Admin API ─────────────────────────────────────────────────

@app.route('/api/admin/data', methods=['GET'])
def get_admin_data():
    if not session.get('is_admin'):
        return jsonify({'error': 'Unauthorized'}), 401
    
    appointments = Appointment.query.order_by(Appointment.date_created.desc()).all()
    patients = Patient.query.order_by(Patient.created_at.desc()).all()
    doctors = Doctor.query.all()
    return jsonify({
        'appointments': [a.to_dict() for a in appointments],
        'patients': [p.to_dict() for p in patients],
        'doctors': [d.to_dict() for d in doctors]
    })

# Doctor CRUD
@app.route('/api/admin/doctors', methods=['POST'])
def add_doctor():
    if not session.get('is_admin'):
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.json
    doctor = Doctor(
        name=data.get('name'),
        specialization=data.get('specialization'),
        phone=data.get('phone', ''),
        experience_years=data.get('experience_years', 0)
    )
    db.session.add(doctor)
    db.session.commit()
    return jsonify({'message': 'Doctor added', 'doctor': doctor.to_dict()}), 201

@app.route('/api/admin/doctors/<int:doc_id>', methods=['DELETE'])
def delete_doctor(doc_id):
    if not session.get('is_admin'):
        return jsonify({'error': 'Unauthorized'}), 401
    
    doctor = Doctor.query.get_or_404(doc_id)
    # Soft delete — mark inactive instead of removing
    doctor.is_active = False
    db.session.commit()
    return jsonify({'message': 'Doctor removed'})

# Appointment management
@app.route('/api/admin/appointments/<int:appt_id>', methods=['PUT'])
def update_appointment(appt_id):
    if not session.get('is_admin'):
        return jsonify({'error': 'Unauthorized'}), 401
    
    data = request.json
    appt = Appointment.query.get_or_404(appt_id)
    if 'status' in data:
        appt.status = data['status']
    db.session.commit()
    return jsonify({'message': 'Appointment updated', 'appointment': appt.to_dict()})

@app.route('/api/admin/appointments/<int:appt_id>', methods=['DELETE'])
def delete_appointment(appt_id):
    if not session.get('is_admin'):
        return jsonify({'error': 'Unauthorized'}), 401
    
    appt = Appointment.query.get_or_404(appt_id)
    db.session.delete(appt)
    db.session.commit()
    return jsonify({'message': 'Appointment deleted'})

# Patient management
@app.route('/api/admin/patients/<int:pat_id>', methods=['DELETE'])
def delete_patient(pat_id):
    if not session.get('is_admin'):
        return jsonify({'error': 'Unauthorized'}), 401
    
    # Delete patient's appointments first
    Appointment.query.filter_by(patient_id=pat_id).delete()
    patient = Patient.query.get_or_404(pat_id)
    db.session.delete(patient)
    db.session.commit()
    return jsonify({'message': 'Patient deleted'})

# ─── Database Initialization ──────────────────────────────────

def init_db():
    with app.app_context():
        db.create_all()
        if not Doctor.query.first():
            doctors = [
                Doctor(name='Dr. Sarah Smith', specialization='Pulmonologist', experience_years=12),
                Doctor(name='Dr. James Wilson', specialization='Neurologist', experience_years=15),
                Doctor(name='Dr. Emily Chen', specialization='Cardiologist', experience_years=10),
                Doctor(name='Dr. Michael Brown', specialization='Orthopedic', experience_years=8),
                Doctor(name='Dr. Lisa Taylor', specialization='Pediatrician', experience_years=20)
            ]
            db.session.bulk_save_objects(doctors)
            db.session.commit()
            print("[OK] Database initialized with seed data.")

if __name__ == '__main__':
    init_db()
    app.run(debug=True)
