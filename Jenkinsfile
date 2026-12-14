// Pipeline CI/CD VioMarket (Node.js + React). Les étapes dont l'outil ou les identifiants manquent sont ignorées avec un message
// explicite ; une étape obligatoire qui échoue fait échouer le build. Aucune publication/déploiement n'est
// déclaré réussi sans registre ni serveur configurés.
pipeline {
  agent any
  options { timestamps(); disableConcurrentBuilds(); timeout(time: 45, unit: 'MINUTES') }

  parameters {
    string(name: 'GIT_BRANCH', defaultValue: 'main', description: 'Branche à construire')
    string(name: 'REGISTRY', defaultValue: '', description: "Registre d'images (ex. registry.example.com/monorg). Vide = pas de publication")
    string(name: 'IMAGE_NAME', defaultValue: 'viomarket-api', description: "Nom de l'image backend")
    string(name: 'WEB_IMAGE_NAME', defaultValue: 'viomarket-web', description: "Nom de l'image web")
    choice(name: 'DEPLOY_ENV', choices: ['none', 'staging', 'production'], description: 'Environnement de déploiement')
    string(name: 'DEPLOY_HOST', defaultValue: '', description: 'Serveur cible (user@hôte)')
    string(name: 'DEPLOY_PATH', defaultValue: '/opt/viomarket', description: 'Dossier du projet sur le serveur (docker-compose.yml et .env)')
    string(name: 'REGISTRY_CREDENTIALS_ID', defaultValue: 'registry-credentials', description: 'Identifiants Jenkins (usernamePassword) du registre')
    string(name: 'SSH_CREDENTIALS_ID', defaultValue: 'deploy-ssh', description: 'Identifiants Jenkins (SSH) du serveur')
    string(name: 'HEALTH_URL', defaultValue: '', description: 'URL de santé après déploiement (ex. https://exemple.com/api/../health/ready)')
  }

  environment { IMAGE_TAG = "${env.BUILD_NUMBER}" }

  stages {
    stage('Checkout') {
      steps { checkout([$class: 'GitSCM', branches: [[name: "*/${params.GIT_BRANCH}"]], userRemoteConfigs: scm.userRemoteConfigs]) }
    }

    stage('Vérification de l\'environnement') {
      steps {
        script {
          env.HAS_NODE = sh(returnStatus: true, script: 'node --version && npm --version') == 0 ? 'true' : 'false'
          env.HAS_DOCKER = sh(returnStatus: true, script: 'docker --version') == 0 ? 'true' : 'false'
          echo "node=${env.HAS_NODE} docker=${env.HAS_DOCKER}"
          if (env.HAS_NODE != 'true') { error('Node.js 20+ est requis pour tester le backend et le frontend.') }
        }
      }
    }

    stage('Backend — dépendances') { steps { dir('backend') { sh 'npm ci --no-audit --no-fund' } } }
    stage('Backend — analyse statique') { steps { dir('backend') { sh 'npm run lint' } } }
    stage('Backend — tests') {
      // Les tests utilisent SQLite en mémoire : aucune base réelle n'est touchée.
      steps { dir('backend') { sh 'npm test' } }
    }

    stage('Frontend — dépendances') { steps { dir('frontend') { sh 'npm ci --no-audit --no-fund' } } }
    stage('Frontend — lint et tests') { steps { dir('frontend') { sh 'npm run lint && npm test' } } }
    stage('Frontend — build') { steps { dir('frontend') { sh 'npm run build' } } }

    stage('Docker — build des images') {
      when { expression { env.HAS_DOCKER == 'true' } }
      steps {
        script {
          def prefix = params.REGISTRY ? "${params.REGISTRY}/" : ''
          env.API_REF = "${prefix}${params.IMAGE_NAME}"
          env.WEB_REF = "${prefix}${params.WEB_IMAGE_NAME}"
          sh 'docker build -t "$API_REF:$IMAGE_TAG" -t "$API_REF:latest" backend'
          sh 'docker build -t "$WEB_REF:$IMAGE_TAG" -t "$WEB_REF:latest" frontend'
        }
      }
    }

    stage('Docker Compose — validation') {
      when { expression { env.HAS_DOCKER == 'true' } }
      steps {
        // .env.example ne contient que des valeurs fictives : sert uniquement à valider la syntaxe.
        sh 'cp .env.example .env && docker compose config -q; status=$?; rm -f .env; exit $status'
      }
    }

    stage('Publication des images') {
      when { allOf { expression { env.HAS_DOCKER == 'true' }; expression { params.REGISTRY?.trim() } } }
      steps {
        withCredentials([usernamePassword(credentialsId: params.REGISTRY_CREDENTIALS_ID, usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
          sh '''
            REG_HOST="${REGISTRY%%/*}"
            echo "$REG_PASS" | docker login "$REG_HOST" -u "$REG_USER" --password-stdin
            docker push "$API_REF:$IMAGE_TAG" && docker push "$API_REF:latest"
            docker push "$WEB_REF:$IMAGE_TAG" && docker push "$WEB_REF:latest"
            docker logout "$REG_HOST"
          '''
        }
      }
    }
    stage('Publication — ignorée') {
      when { expression { !params.REGISTRY?.trim() } }
      steps { echo 'Aucun registre configuré : images NON publiées.' }
    }

    stage('Déploiement') {
      when { expression { params.DEPLOY_ENV != 'none' } }
      steps {
        script {
          if (!params.DEPLOY_HOST?.trim()) { error('DEPLOY_ENV choisi mais DEPLOY_HOST est vide : déploiement impossible.') }
          if (!params.REGISTRY?.trim()) { error("Le déploiement exige un registre (REGISTRY) pour récupérer les images.") }
        }
        sshagent(credentials: [params.SSH_CREDENTIALS_ID]) {
          sh '''
            ssh -o StrictHostKeyChecking=yes "$DEPLOY_HOST" \
              "cd '$DEPLOY_PATH' && export IMAGE_NAME='$API_REF' WEB_IMAGE_NAME='$WEB_REF' IMAGE_TAG='$IMAGE_TAG' && docker compose pull api web && docker compose up -d api web"
          '''
        }
      }
    }

    stage('Vérification de santé') {
      when { expression { params.DEPLOY_ENV != 'none' } }
      steps {
        script {
          if (!params.HEALTH_URL?.trim()) { error('HEALTH_URL requis pour valider un déploiement.') }
          retry(10) { sleep 6; sh 'curl -fsS "$HEALTH_URL"' }
        }
      }
    }
  }

  post {
    always { echo "Build ${env.BUILD_NUMBER} terminé : ${currentBuild.currentResult}" }
    failure { echo "Échec : consultez l'étape en erreur ci-dessus." }
  }
}
