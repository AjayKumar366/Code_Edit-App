terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = "ap-south-1"
}

data "aws_ami" "ubuntu_24_04" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

resource "aws_key_pair" "deployer" {
    key_name = "code-editor-key"
    public_key = file("~/.ssh/code_editor_ec2.pub")
}

resource "aws_security_group" "code_editor_sg" {
    name        = "code-editor-sg"
    description = "Allow SSH, HTTP, HTTPS, and Grafana"

    ingress {
        description = "SSH"
        from_port   = 22
        to_port     = 22
        protocol    = "tcp"
        cidr_blocks = ["0.0.0.0/0"]
    }

    ingress {
        description = "HTTP"
        from_port   = 80
        to_port     = 80
        protocol    = "tcp"
        cidr_blocks = ["0.0.0.0/0"]
    }

    ingress {
        description = "HTTPS"
        from_port   = 443
        to_port     = 443
        protocol    = "tcp"
        cidr_blocks = ["0.0.0.0/0"]
    }

    egress {
        from_port   = 0
        to_port     = 0
        protocol    = "-1"
        cidr_blocks = ["0.0.0.0/0"]
    }
}

resource "aws_instance" "app_server" {
    ami                    = data.aws_ami.ubuntu_24_04.id
    instance_type          = "t3.small"
    key_name               = aws_key_pair.deployer.key_name
    vpc_security_group_ids = [aws_security_group.code_editor_sg.id]

    root_block_device {
        volume_size = 20
        volume_type = "gp3"
    }

    user_data = <<-EOF
                #!/bin/bash
                apt-get update -y
                apt-get install -y docker.io docker-compose-v2 git
                systemctl enable --now docker
                usermod -aG docker ubuntu

                docker pull node:20-alpine
                docker pull python:3.11-alpine
                docker pull eclipse-temurin:17-jdk-alpine
                EOF
    
    tags = {
        Name = "code-editor-prod"
    }
}

output "ec2_public_ip" {
    value = aws_instance.app_server.public_ip
}